#!/usr/bin/env node
// tools/simtest.mjs — 화면 없는 대량 검사 (ARCHITECTURE 16.6절).
//
//   node tools/simtest.mjs [suite…] [--matches 40] [--seed 1] [--seeds 1,101,7000] [--half 120] [--teams all|kor,fra,…] [--pitch all|<id>,…]
//                          [--diff normal|all|<팀0>,<팀1>] [--no-hazards] [--equiv 6] [--determinism 4] [--debug]
//                          [--stub ai,specials] [--min-tps 15000] [--targets warn|fail] [--profile] [--json <파일>] [--quiet]
//
// --seeds: matches 묶음을 씨앗마다 --matches 경기씩 돌려 모두의 평균으로 판정한다 (PLAY3 3.3 — 40경기 한 번은 골이 6.3–7.2 로 흔들린다).
//          판정: BALANCE.match.targets 밖 = --targets 의 값(warn|fail), 그 안이지만 match.goals 밖 = WARN
// suite: data matches specials inputs equiv determinism physics perf controls realism pitchfit ballphys possession shots all  (적지 않으면 data matches equiv determinism)
//        pitchfit · ballphys · possession · shots 는 tools/simtest/<이름>.mjs 를 부른다 (없으면 SKIP)
// 끝 코드: FAIL 이 있으면 1, 인자 오류는 2.

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  loadData, listTeams, listPitches, getSpecial, heroSpecials, resolveTeam, statLerp, BALANCE,
} from '../src/data/index.js';
import { validateData } from '../src/data/validate.js';
import { DIFFICULTIES, ARCHETYPES } from '../src/data/enums.js';
import { hashSeed, makeRng, rand, randInt } from '../src/core/rng.js';
import * as simIndex from '../src/sim/index.js';
import * as realAI from '../src/sim/ai/index.js';
import * as realSpecials from '../src/sim/specials/index.js';
import { makeSim } from '../src/sim/core.js';
import { FallbackAI, FallbackSpecials } from '../src/sim/fallback.js';
import { runControlsSync } from './simtest/controls_proof.mjs';
import { runRealismSync } from './simtest/realism.mjs';
import { worldHash } from '../src/sim/debug.js';
import { groundPassSpeed, lobPassSpeed, solveShot } from '../src/sim/actions.js';
import { checkMatch, checkEvent, diffMatch } from './schema.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SUITES = ['data', 'matches', 'specials', 'inputs', 'equiv', 'determinism', 'physics', 'perf', 'controls', 'realism', 'pitchfit', 'ballphys', 'possession', 'shots'];
// football-2 0단계 C: 바깥 파일 묶음 (tools/simtest/<이름>.mjs, 파일이 없으면 SKIP). 계약은 suiteFile 위 주석
const FILE_SUITES = ['pitchfit', 'ballphys', 'possession', 'shots'];
const DEFAULT_SUITES = ['data', 'matches', 'equiv', 'determinism'];
const F = BALANCE.field;
const M = BALANCE.match;
const PR = BALANCE.player.radius;
const L = F.halfLength;

// ── 인자 ───────────────────────────────────────────────────────────────────────

function usage(msg) {
  process.stderr.write(`simtest: ${msg}\n사용법: node tools/simtest.mjs [suite…] [--matches N] [--seed N] [--seeds N,N,…] [--half S] [--teams all|ids] [--pitch all|ids] [--diff normal|all|a,b] [--no-hazards] [--equiv N] [--determinism N] [--debug] [--stub ai,specials] [--min-tps N] [--targets warn|fail] [--profile] [--json 파일] [--quiet]\n`);
  process.exit(2);
}

function parseArgs(argv) {
  const o = {
    suites: [], matches: 40, seed: 1, seeds: null, half: 120, teams: 'all', pitch: 'all', diff: 'normal', hazards: true, equiv: 6, determinism: 4,
    debug: false, stub: [], minTps: 15000, targets: 'warn', profile: false, json: null, quiet: false,
  };
  const intArg = (i, name, min) => {
    const v = Number(argv[i]);
    if (!Number.isInteger(v) || v < min) usage(`${name} 는 ${min} 이상의 정수`);
    return v;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      if (a === 'all') o.suites.push(...SUITES);
      else if (SUITES.includes(a)) o.suites.push(a);
      else usage(`모르는 suite '${a}'`);
      continue;
    }
    const need = () => { if (i + 1 >= argv.length) usage(`${a} 에 값이 없음`); return ++i; };
    switch (a) {
      case '--matches': o.matches = intArg(need(), a, 1); break;
      case '--seed': o.seed = intArg(need(), a, 0); break;
      case '--seeds': {
        o.seeds = argv[need()].split(',').map((x) => Number(x.trim()));
        if (!o.seeds.length || o.seeds.some((x) => !Number.isInteger(x) || x < 0)) usage('--seeds 는 0 이상의 정수를 쉼표로');
        break;
      }
      case '--half': o.half = intArg(need(), a, 10); if (o.half > 600) usage('--half 는 10…600'); break;
      case '--teams': o.teams = argv[need()]; break;
      case '--pitch': o.pitch = argv[need()]; break;
      case '--diff': o.diff = argv[need()]; break;
      case '--no-hazards': o.hazards = false; break;
      case '--equiv': o.equiv = intArg(need(), a, 1); break;
      case '--determinism': o.determinism = intArg(need(), a, 1); break;
      case '--debug': o.debug = true; break;
      case '--stub': o.stub = argv[need()].split(',').map((s) => s.trim()).filter(Boolean); break;
      case '--min-tps': o.minTps = intArg(need(), a, 1); break;
      case '--targets': o.targets = argv[need()]; if (!['warn', 'fail'].includes(o.targets)) usage('--targets 는 warn|fail'); break;
      case '--profile': o.profile = true; break;
      case '--json': o.json = argv[need()]; break;
      case '--quiet': o.quiet = true; break;
      default: usage(`모르는 인자 '${a}'`);
    }
  }
  for (const s of o.stub) if (s !== 'ai' && s !== 'specials') usage(`--stub 는 ai,specials 중에서 ('${s}')`);
  if (!o.suites.length) o.suites = DEFAULT_SUITES.slice();
  o.suites = SUITES.filter((s) => o.suites.includes(s));
  return o;
}

function resolveLists(o) {
  const allTeams = listTeams().map((t) => t.id);
  const allPitches = listPitches().map((p) => p.id);
  const teams = o.teams === 'all' ? allTeams : o.teams.split(',').map((s) => s.trim());
  for (const t of teams) if (!allTeams.includes(t)) usage(`모르는 팀 '${t}'`);
  const pitches = o.pitch === 'all' ? allPitches : o.pitch.split(',').map((s) => s.trim());
  for (const p of pitches) if (!allPitches.includes(p)) usage(`모르는 경기장 '${p}'`);
  let diff;
  if (o.diff === 'all') diff = 'all';
  else {
    const parts = o.diff.split(',');
    for (const d of parts) if (!DIFFICULTIES.includes(d)) usage(`모르는 난이도 '${d}'`);
    diff = parts.length === 1 ? [parts[0], parts[0]] : [parts[0], parts[1]];
  }
  return { teams, pitches, diff, allTeams };
}

// ── 출력 ───────────────────────────────────────────────────────────────────────

const RANK = { PASS: 0, SKIP: 0, WARN: 1, FAIL: 2 };

function makeReport(o) {
  const rep = { v: 1, args: process.argv.slice(2), suites: {}, matches: [], perf: null };
  let warn = 0; let failN = 0;
  function line(suite, status, text) {
    if (status === 'WARN') warn++;
    if (status === 'FAIL') failN++;
    if (!o.quiet || status === 'WARN' || status === 'FAIL') process.stdout.write(`${`[${suite}]`.padEnd(15)}${status.padEnd(6)}${text}\n`);
  }
  function check(suite, name, status, value, target, detail, text) {
    const s = rep.suites[suite] || (rep.suites[suite] = { status: 'PASS', checks: [] });
    s.checks.push({ name, status, value: value === undefined ? null : value, target: target === undefined ? null : target, detail: detail || '' });
    if (RANK[status] > RANK[s.status]) s.status = status;
    line(suite, status, text);
  }
  function note(text) {
    if (!o.quiet) process.stdout.write(`${''.padEnd(21)}${text}\n`);
  }
  return { rep, line, check, note, counts: () => ({ warn, fail: failN }) };
}

const fmt = (v, n = 2) => (Number.isFinite(v) ? Number(v.toFixed(n)).toString() : String(v));
const hex8 = (s) => (hashSeed(s) >>> 0).toString(16).padStart(8, '0');

// ── 시뮬레이션 만들기 ───────────────────────────────────────────────────────────

function isPlaceholder(mod, fallback) {
  return Object.getOwnPropertyNames(fallback).every((k) => mod[k] === fallback[k]);
}

function buildSims(o) {
  const stubAI = o.stub.includes('ai');
  const stubSp = o.stub.includes('specials');
  const ai = stubAI ? FallbackAI : realAI;
  const specials = stubSp ? FallbackSpecials : realSpecials;
  const sim = !stubAI && !stubSp ? simIndex : makeSim({ ai, specials });
  return {
    sim, ai, specials,
    aiIsFallback: stubAI || isPlaceholder(realAI, FallbackAI),
    specialsIsFallback: stubSp || isPlaceholder(realSpecials, FallbackSpecials),
  };
}

/** 버튼 계약 · 물리 측정용: AI 가 아무것도 하지 않는다. */
const IdleAI = Object.freeze({
  initAI: FallbackAI.initAI,
  thinkAI(match) {
    for (const p of match.players) {
      if (p.ctrl !== -1) continue;
      const c = p.cmd;
      c.mx = 0; c.mz = 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = false; c.switch = false; c.gk = null;
    }
  },
  aiClashMash: FallbackAI.aiClashMash,
  aiGkSpecial: FallbackAI.aiGkSpecial,
});

function pairing(i, o, L2, seed = o.seed) {
  const T = L2.teams; const n = T.length;
  const home = T[i % n];
  let away = T[(3 * i + 1) % n];
  if (away === home && n > 1) away = T[(3 * i + 2) % n];
  const pitch = L2.pitches[i % L2.pitches.length];
  const difficulty = L2.diff === 'all' ? DIFFICULTIES[i % DIFFICULTIES.length] : L2.diff.slice();
  return {
    home, away, pitch, seed: seed + i, difficulty, halfSeconds: o.half, headless: true, humans: [], debug: o.debug,
    options: { hazards: o.hazards },
  };
}

function reproCmd(cfg, o, suite = 'matches') {
  const d = Array.isArray(cfg.difficulty) ? cfg.difficulty.join(',') : cfg.difficulty;
  const stub = o.stub.length ? ` --stub ${o.stub.join(',')}` : '';
  return `node tools/simtest.mjs ${suite} --matches 1 --seed ${cfg.seed} --teams ${cfg.home},${cfg.away} --pitch ${cfg.pitch} --diff ${d} --half ${cfg.halfSeconds}${o.hazards ? '' : ' --no-hazards'}${stub} --debug`;
}

function dumpFail(sim, match, seed, tag = '') {
  const dir = join(ROOT, '.work', 'simtest');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `fail-${seed}${tag}.json`);
  writeFileSync(file, sim.serialize(match));
  return relative(ROOT, file);
}

// ── 틱마다의 검사 (16.6절의 표) ────────────────────────────────────────────────

const TOUCH_EVENTS = new Set(['kick', 'trap', 'possession', 'ballBody', 'catch', 'parry', 'dropBall']);
const P_NUMS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'ki', 'stamina', 'poise'];
const B_NUMS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz'];
const BALL_X = L + F.goal.depth + 0.5;
const BALL_Z = F.halfWidth + 0.5;
const PL_X = L - PR + 0.001;
const PL_Z = F.halfWidth - PR + 0.001;
const STUCK_FREE = new Set(['idle', 'move', 'emote', 'out']);
const LIMIT = {
  any: 600,
  charge: Math.max(BALANCE.shot.autoReleaseTicks, BALANCE.special.power.chargeMaxTicks) + 10,
  gkHold: BALANCE.gk.hold.hardMaxTicks + 10,
  special: 900,
};

function inMouth(x, y, z) {
  return Math.abs(x) > L && Math.abs(z) <= F.goal.halfWidth && y <= F.goal.height;
}

/** 경기 하나를 지켜보는 것. tick() 은 step 뒤에 부르고, 위반이면 { check, msg, player } 를 돌려준다. */
function makeWatch(match, o) {
  const cfg = match.cfg;
  const endLimit = 2 * cfg.halfTicks + M.golden.noGkAtTicks + 3600;
  const st = {
    score: [0, 0], playTicks: 0, stall: 0, lastSim: match.simTick,
    ent: match.players.map((p) => ({ state: p.state, st: p.stateTick, since: match.simTick })),
    prevBall: { x: match.ball.x, y: match.ball.y, z: match.ball.z },
    possChanges: 0, possChangesRaw: 0, knockdowns: 0, releases: [], goals: 0, regScore: [0, 0], counts: { nan: 0, bounds: 0, stuck: 0, stall: 0, ghost: 0 },
  };
  const fail = (check, msg, player = -1) => ({ check, msg, player, state: player >= 0 ? match.players[player].state : null });

  function events() {
    let touched = false; let goalEv = 0;
    for (const ev of match.events) {
      const errs = checkEvent(ev, match);
      if (errs.length) return { f: fail('shape', `사건 ${ev.type}: ${errs.slice(0, 3).join('; ')}`) };
      if (TOUCH_EVENTS.has(ev.type)) touched = true;
      // FOOTBALL2 0.2: 공식 바뀜은 킥오프 · 드롭을 뺀다(골 뒤 킥오프는 뺏은 것이 아님). 보조(raw)는 예전 방식 — 기록만 한다
      if (ev.type === 'possession' && ev.prevTeam !== -1 && ev.team !== ev.prevTeam) {
        st.possChangesRaw++;
        if (ev.how !== 'kickoff' && ev.how !== 'drop') st.possChanges++;
      }
      else if (ev.type === 'knockdown') st.knockdowns++;
      else if (ev.type === 'special' && ev.phase === 'release') st.releases.push(ev.id);
      else if (ev.type === 'goal') {
        goalEv++;
        const b = match.ball; const pb = st.prevBall;
        if (!inMouth(b.x, b.y, b.z) && !inMouth(pb.x, pb.y, pb.z) && !inMouth(ev.x, ev.y, ev.z)) {
          st.counts.ghost++;
          return { f: fail('goal', `유령 골: 공 (${fmt(b.x)}, ${fmt(b.y)}, ${fmt(b.z)})`) };
        }
      }
    }
    return { touched, goalEv };
  }

  function finite() {
    for (const p of match.players) for (const k of P_NUMS) if (!Number.isFinite(p[k])) { st.counts.nan++; return fail('finite', `player.${k} = ${p[k]}`, p.id); }
    const b = match.ball;
    for (const k of B_NUMS) if (!Number.isFinite(b[k])) { st.counts.nan++; return fail('finite', `ball.${k} = ${b[k]}`); }
    if (!Number.isFinite(match.time.scale) || !Number.isFinite(match.clock.ticks)) { st.counts.nan++; return fail('finite', 'time.scale/clock.ticks'); }
    return null;
  }

  function bounds() {
    const b = match.ball;
    if (Math.abs(b.x) > BALL_X || Math.abs(b.z) > BALL_Z || b.y < -0.05 || b.y > 120) { st.counts.bounds++; return fail('bounds', `공 (${fmt(b.x, 3)}, ${fmt(b.y, 3)}, ${fmt(b.z, 3)})`); }
    for (const p of match.players) {
      if (Math.abs(p.x) > PL_X || Math.abs(p.z) > PL_Z || p.y < -0.05 || p.y > 30) { st.counts.bounds++; return fail('bounds', `선수 (${fmt(p.x, 3)}, ${fmt(p.y, 3)}, ${fmt(p.z, 3)})`, p.id); }
    }
    return null;
  }

  function stuck() {
    for (const p of match.players) {
      const e = st.ent[p.id];
      if (p.state !== e.state || p.stateTick < e.st) { e.state = p.state; e.since = match.simTick; }
      e.st = p.stateTick;
      if (STUCK_FREE.has(p.state)) continue;
      const lim = LIMIT[p.state] || LIMIT.any;
      const world = match.simTick - e.since;
      if (p.stateTick > lim || world > lim * 3) { st.counts.stuck++; return fail('stuck', `${p.state} ${fmt(p.stateTick, 0)}틱 (세계 ${world}틱, 한도 ${lim})`, p.id); }
    }
    return null;
  }

  function tick() {
    const ev = events();
    if (ev.f) return ev.f;
    const advanced = match.simTick - st.lastSim;
    st.lastSim = match.simTick;
    const b = match.ball;
    // score
    const s = match.score;
    const inc = s[0] + s[1] - st.score[0] - st.score[1];
    if (s[0] < st.score[0] || s[1] < st.score[1]) return fail('score', `점수가 줄었다 ${st.score} → ${s}`);
    if (inc !== ev.goalEv) return fail('score', `점수 ${st.score} → ${s} 인데 goal 사건 ${ev.goalEv}`);
    st.goals += inc;
    st.score = [s[0], s[1]];
    if (match.period <= 2) st.regScore = [s[0], s[1]];
    // finite · bounds · shape · stuck
    let f = finite() || bounds();
    if (f) return f;
    const errs = checkMatch(match, { deep: match.tick % 600 === 0 });
    if (errs.length) return fail('shape', errs.slice(0, 3).join('; '));
    f = stuck();
    if (f) return f;
    // stall
    if (match.phase === 'play') {
      st.playTicks += advanced;
      if (ev.touched || b.mode === 'owned' || b.mode === 'held' || b.mode === 'special') st.stall = 0;
      else st.stall += advanced;
      if (st.stall > M.stall.noTouchTicks + 60) { st.counts.stall++; return fail('stall', `공에 ${st.stall} 세계 틱 동안 아무도 닿지 않음 (드롭볼이 없었다)`); }
    } else st.stall = 0;
    // phase
    if (cfg.headless && match.phase !== 'play' && match.phase !== 'ended' && match.phaseLen >= 0 && match.phaseTick > match.phaseLen + 5) return fail('phase', `${match.phase} 가 ${match.phaseTick}틱 (길이 ${match.phaseLen})`);
    if (cfg.headless && match.cine && match.cine.len > 0) return fail('phase', `화면 없는 실행인데 cine.len ${match.cine.len}`);
    if (match.cineQ.length > 8) return fail('phase', `cineQ ${match.cineQ.length}`);
    // end
    if (st.playTicks > endLimit && match.phase !== 'ended') return fail('end', `play ${st.playTicks}틱이 지나도 끝나지 않음`);
    st.prevBall = { x: b.x, y: b.y, z: b.z };
    return null;
  }
  return { tick, st };
}

/** 검사하며 끝까지 돈다. inputsFn(match) → inputs. */
function runChecked(sim, cfg, o, inputsFn) {
  const match = sim.createMatch(cfg);
  const w = makeWatch(match, o);
  const init = checkMatch(match);
  if (init.length) return { match, watch: w, fail: { check: 'shape', msg: `만든 직후: ${init.slice(0, 3).join('; ')}`, player: -1, state: null } };
  const hardCap = (2 * match.cfg.halfTicks + M.golden.noGkAtTicks + 3600) * 4;
  while (match.phase !== 'ended') {
    try {
      sim.step(match, inputsFn ? inputsFn(match) : []);
    } catch (e) {
      return { match, watch: w, fail: { check: 'throw', msg: String(e && e.message || e).slice(0, 300), player: -1, state: null } };
    }
    const f = w.tick();
    if (f) return { match, watch: w, fail: f };
    if (match.tick > hardCap) return { match, watch: w, fail: { check: 'end', msg: `${match.tick}틱이 지나도 끝나지 않음`, player: -1, state: null } };
  }
  return { match, watch: w, fail: null };
}

function failLine(R, suite, sim, res, cfg, o, tag = '') {
  const f = res.fail;
  const file = dumpFail(sim, res.match, cfg.seed, tag);
  R.check(suite, f.check, 'FAIL', null, null, f.msg,
    `${f.check} seed=${cfg.seed} tick=${res.match.tick} player=${f.player} state=${f.state || '-'} — ${f.msg}  (${file}; ${reproCmd(cfg, o, suite === 'inputs' ? 'inputs' : 'matches')})`);
}

// ── data ───────────────────────────────────────────────────────────────────────

function suiteData(R) {
  const r = validateData();
  R.check('data', 'validateData', r.errors.length ? 'FAIL' : 'PASS', r.errors.length, 0, '', `validateData — 오류 ${r.errors.length}, 경고 ${r.warnings.length}`);
  for (const e of r.errors.slice(0, 20)) R.note(`오류: ${e}`);
  for (const w of r.warnings.slice(0, 20)) R.note(`경고: ${w}`);
}

// ── matches ────────────────────────────────────────────────────────────────────

function archetypeUniverse() {
  const names = [];
  for (const k of ['shot', 'dribble', 'defense', 'save']) for (const a of ARCHETYPES[k]) names.push(`${k}:${a}`);
  const ult = [];
  for (const t of listTeams()) {
    const id = resolveTeam(t.id).ultimate;
    if (id && !ult.includes(id)) ult.push(id);
  }
  return { names, ult };
}

/** 범위 밖 = --targets 의 값, 범위 안이지만 목표(goal, 있으면) 밖 = WARN. */
function metricLine(R, o, name, value, range, scale, goal = null) {
  const lo = range[0] * scale; const hi = range[1] * scale;
  const ok = value >= lo && value <= hi;
  const near = !goal || (value >= goal[0] * scale && value <= goal[1] * scale);
  const status = ok ? (near ? 'PASS' : 'WARN') : (o.targets === 'fail' ? 'FAIL' : 'WARN');
  R.check('matches', name, status, Number(fmt(value, 3)), [Number(fmt(lo, 2)), Number(fmt(hi, 2))], '', `${name} ${fmt(value, 2)} (기준 ${fmt(lo, 2)}–${fmt(hi, 2)}${goal ? `, 목표 ${fmt(goal[0] * scale, 2)}–${fmt(goal[1] * scale, 2)}` : ''})`);
}

function suiteMatches(R, S, o, L2) {
  const seeds = o.seeds || [o.seed];
  const n = o.matches * seeds.length;
  const per = seeds.map(() => ({ goals: 0, n: 0 }));
  const agg = { done: 0, goals: 0, specials: 0, poss: 0, possRaw: 0, kd: 0, passes: 0, passesDone: 0, playTicks: 0, nil: 0, releases: new Map(), fails: 0 };
  const counts = { nan: 0, bounds: 0, stuck: 0, stall: 0, ghost: 0 };
  for (let i = 0; i < n; i++) {
    const si = Math.floor(i / o.matches);
    const cfg = pairing(i % o.matches, o, L2, seeds[si]);
    const res = runChecked(S.sim, cfg, o, null);
    const st = res.watch.st;
    for (const k of Object.keys(counts)) counts[k] += st.counts[k];
    if (res.fail) { agg.fails++; failLine(R, 'matches', S.sim, res, cfg, o); continue; }
    const m = res.match;
    const sum = S.sim.summarize(m);
    const perMin = st.playTicks / 3600;
    const metrics = {
      goals: m.score[0] + m.score[1],
      specialsPerTeam: (m.teams[0].stats.specials + m.teams[1].stats.specials) / 2,
      possessionChangesPerMin: perMin > 0 ? st.possChanges / perMin : 0,
      possessionChangesRawPerMin: perMin > 0 ? st.possChangesRaw / perMin : 0,
      knockdownsPerMin: perMin > 0 ? st.knockdowns / perMin : 0,
      passes: m.teams[0].stats.passes + m.teams[1].stats.passes,
      passesDone: m.teams[0].stats.passesDone + m.teams[1].stats.passesDone,
      playTicks: st.playTicks,
    };
    agg.done++;
    per[si].goals += metrics.goals; per[si].n++;
    agg.goals += metrics.goals; agg.specials += metrics.specialsPerTeam; agg.poss += metrics.possessionChangesPerMin; agg.possRaw += metrics.possessionChangesRawPerMin; agg.kd += metrics.knockdownsPerMin;
    agg.passes += metrics.passes; agg.passesDone += metrics.passesDone; agg.playTicks += st.playTicks;
    if (st.regScore[0] === 0 && st.regScore[1] === 0) agg.nil++;
    for (const id of st.releases) agg.releases.set(id, (agg.releases.get(id) || 0) + 1);
    R.rep.matches.push({ seed: cfg.seed, home: cfg.home, away: cfg.away, pitch: cfg.pitch, score: [m.score[0], m.score[1]], ticks: m.tick, summaryHash: hex8(JSON.stringify(sum)), metrics });
  }
  const okAll = agg.fails === 0;
  R.check('matches', 'run', okAll ? 'PASS' : 'FAIL', agg.done, n, '',
    `${agg.done}/${n} 끝남 · NaN ${counts.nan} · 경계 ${counts.bounds} · 끼임 ${counts.stuck} · 교착 ${counts.stall} · 유령 골 ${counts.ghost}`);
  if (!agg.done) return;
  const k = o.half / 120;
  const T = M.targets; const G = M.goals;
  metricLine(R, o, 'goalsPerMatch', agg.goals / agg.done, T.goalsPerMatch, k, G.goalsPerMatch);
  if (seeds.length > 1) R.check('matches', 'goalsPerSeed', 'INFO', per.map((x) => Number(fmt(x.goals / (x.n || 1), 2))), null, '', `씨앗별 골 ${seeds.map((x, i) => `${x}: ${fmt(per[i].goals / (per[i].n || 1), 2)}`).join(' · ')}`);
  if (S.specialsIsFallback) R.check('matches', 'specialsPerTeam', 'SKIP', null, null, 'stub', `specialsPerTeam — 필살기가 대역(FallbackSpecials)이라 건너뜀`);
  else metricLine(R, o, 'specialsPerTeam', agg.specials / agg.done, T.specialsPerTeam, k);
  metricLine(R, o, 'possessionChangesPerMin', agg.poss / agg.done, T.possessionChangesPerMin, 1);
  { const raw = agg.possRaw / agg.done;   // 보조 지표 (FOOTBALL2 0.2): 판정하지 않고 기록만
    R.check('matches', 'possessionChangesRawPerMin', 'INFO', Number(fmt(raw, 3)), null, '', `possessionChangesRawPerMin ${fmt(raw, 2)} (보조 — 킥오프 · 드롭 포함, 판정 없음)`); }
  metricLine(R, o, 'knockdownsPerMin', agg.kd / agg.done, T.knockdownsPerMin, 1, G.knockdownsPerMin);
  metricLine(R, o, 'passCompletion', agg.passes > 0 ? agg.passesDone / agg.passes : 0, T.passCompletion, 1, G.passCompletion);
  const nilRate = agg.nil / agg.done;
  R.check('matches', 'nilNil', nilRate > 0.25 ? 'WARN' : 'PASS', Number(fmt(nilRate, 3)), 0.25, '', `정규 시간 0 : 0 ${fmt(nilRate * 100, 1)}% (25% 이하)`);
  // 원형 덮기
  if (S.specialsIsFallback) {
    R.check('coverage', 'archetypes', 'SKIP', null, null, 'stub', '원형 덮기 — 필살기가 대역(FallbackSpecials)이라 건너뜀');
    return;
  }
  const U = archetypeUniverse();
  const seen = new Set(); const seenUlt = new Set();
  for (const id of agg.releases.keys()) {
    const sp = getSpecial(id);
    if (sp.kind === 'ultimate') seenUlt.add(id); else seen.add(`${sp.kind}:${sp.archetype}`);
  }
  const missing = U.names.filter((x) => !seen.has(x)).concat(U.ult.filter((id) => !seenUlt.has(id)).map((id) => `ultimate:${getSpecial(id).archetype}`));
  const have = U.names.filter((x) => seen.has(x)).length;
  const haveU = U.ult.filter((id) => seenUlt.has(id)).length;
  R.check('coverage', 'archetypes', missing.length ? 'WARN' : 'PASS', have + haveU, U.names.length + U.ult.length, missing.join(' '),
    `원형 ${have}/${U.names.length} · 궁극기 ${haveU}/${U.ult.length}${missing.length ? ` — 안 나옴: ${missing.join(' ')}` : ''}`);
}

// ── specials ───────────────────────────────────────────────────────────────────

/** 필살기 목록 (roster 의 팀 순서 · 선수 순서) — 영웅의 네 칸과 팀의 궁극기. 주인의 팀과 함께. */
function specialsCatalogue() {
  const out = [];
  const seen = new Set();
  for (const t of listTeams()) {
    const team = resolveTeam(t.id);
    for (const slot of team.slots) {
      const sp = heroSpecials(slot.heroId);
      for (const k of ['shot', 'dribble', 'defense', 'save']) {
        const s = sp[k];
        if (s && !seen.has(s.id)) { seen.add(s.id); out.push({ id: s.id, team: t.id }); }
      }
    }
    if (team.ultimate && !seen.has(team.ultimate)) { seen.add(team.ultimate); out.push({ id: team.ultimate, team: t.id }); }
  }
  return out;
}

const END_REASONS = new Set(['goal', 'catch', 'parry', 'blocked', 'dead', 'expired', 'done', 'duel', 'interrupted']);

function runSpecialOnce(sim, id, team, away, o, headless) {
  const cfg = { home: team, away, seed: o.seed, headless, debug: true, humans: [], options: headless ? {} : { cutin: 'full', intro: false } };
  const m = sim.createMatch(cfg);
  if (!sim.debugScenario(m, { type: 'special', id })) return { err: 'debugScenario 가 false' };
  const seq = []; const ents = new Map(); const allEnts = new Map(); let denied = null; let specialBall = false; let released = false; let endTick = -1;
  const clash = new Set(); const summon = new Set();
  for (let t = 0; t < 1400 && m.phase !== 'ended'; t++) {
    try { sim.step(m, []); } catch (e) { return { err: `던짐: ${e.message}` }; }
    for (const ev of m.events) {
      if (ev.type === 'special' && ev.id === id) { seq.push({ phase: ev.phase, tick: m.tick, ev }); if (ev.phase === 'release') released = true; if (ev.phase === 'end') endTick = m.tick; }
      else if (ev.type === 'specialDenied') denied = ev;
      // 계약과 다름 (16.6절 "모든 entSpawn 이 end 뒤 300틱 안에 entEnd"): 짝을 보는 것은 시험하는 이 한 번(end 전에 생긴 그 id 의 개체)이다.
      // 그 뒤에도 AI 가 경기를 이어 가며 건 필살기(같은 필살기를 다시 건 것 포함)의 개체는 창이 끝날 때 아직 살아 있을 수 있다 —
      // 그런 것은 entEnd 없이 match.ents 에서 사라지지 않았는지만 본다 (아래)
      else if (ev.type === 'entSpawn') { allEnts.set(ev.ent, m.tick); if (ev.specialId === id && endTick < 0) ents.set(ev.ent, m.tick); }
      else if (ev.type === 'entEnd') { ents.delete(ev.ent); allEnts.delete(ev.ent); }
      else if (ev.type === 'clash') clash.add(ev.stage);
      else if (ev.type === 'summon' && ev.specialId === id) summon.add(ev.stage);
    }
    if (released && endTick < 0 && m.ball.mode === 'special') specialBall = true;
    if (endTick >= 0 && m.tick > endTick + 300) break;
    if (seq.length === 0 && t > 900) break;
  }
  // entEnd 없이 match.ents 에서 사라진 개체는 누구의 것이든 샌 것이다
  for (const [e, t0] of allEnts) if (!m.ents.some((x) => x.id === e)) ents.set(e, t0);
  return { seq, denied, specialBall, clash, summon, ents, endTick };
}

function suiteSpecials(R, S, o) {
  if (S.specialsIsFallback) {
    R.check('specials', 'all', 'SKIP', null, null, 'stub', '필살기 104 — 필살기가 대역(FallbackSpecials)이라 건너뜀');
    return;
  }
  const teams = listTeams().map((t) => t.id);
  const list = specialsCatalogue();
  let ok = 0; const bad = [];
  for (const { id, team } of list) {
    const away = teams[(teams.indexOf(team) + 1) % teams.length];
    const sp = getSpecial(id);
    const r = runSpecialOnce(S.sim, id, team, away, o, true);
    const why = [];
    if (r.err) why.push(r.err);
    else {
      const phases = r.seq.map((x) => x.phase);
      const order = ['cutin', 'windup', 'release'];
      let at = 0;
      for (const ph of phases) { if (ph === order[at]) at++; if (at === 3) break; }
      if (at < 3) why.push(`순서 ${phases.join('>') || '없음'}`);
      const end = r.seq.find((x) => x.phase === 'end');
      if (!end) why.push('end 없음');
      else if (!END_REASONS.has(end.ev.reason)) why.push(`end.reason ${end.ev.reason}`);
      if (r.denied) why.push(`specialDenied ${r.denied.reason}`);
      if ((sp.kind === 'shot' || sp.kind === 'ultimate') && !r.specialBall) why.push("ball.mode 'special' 인 틱 없음");
      if (sp.kind === 'save' && !(r.clash.has('start') && r.clash.has('result'))) why.push('clash start/result 없음');
      if (sp.summon && !(r.summon.has('appear') && r.summon.has('leave'))) why.push('summon appear/leave 없음');
      if (r.ents.size) why.push(`entEnd 없는 개체 ${r.ents.size}`);
      if (!why.length) {
        const r2 = runSpecialOnce(S.sim, id, team, away, o, false);
        const cut = r2.seq && r2.seq.find((x) => x.phase === 'cutin');
        const wind = r2.seq && r2.seq.find((x) => x.phase === 'windup');
        const C = BALANCE.special.cutin[sp.kind];
        const want = C ? C.first : null;
        if (!cut || !wind) why.push('cutin 판: cutin/windup 없음');
        else {
          if (want !== null && cut.ev.len !== want) why.push(`cutin.len ${cut.ev.len} (기대 ${want})`);
          // 7장: 길이 L 의 정지는 요청 틱 뒤 L 틱을 서고 L+1 번째 틱에 windup
          if (wind.tick - cut.tick !== cut.ev.len + 1) why.push(`windup 이 cutin 뒤 ${wind.tick - cut.tick}틱 (기대 ${cut.ev.len + 1})`);
        }
      }
    }
    if (why.length) bad.push(`${id}: ${why.join(', ')}`); else ok++;
  }
  R.check('specials', 'all', bad.length ? 'FAIL' : 'PASS', ok, list.length, bad.slice(0, 20).join(' | '), `필살기 ${ok}/${list.length} 흐름 통과`);
  for (const b of bad.slice(0, 20)) R.note(b);
}

// ── inputs ─────────────────────────────────────────────────────────────────────

const BTN = ['a', 'b', 'c', 's', 'ult', 'sprint', 'switch'];
const BTN_RATE = { a: 0.08, b: 0.05, c: 0.03, s: 0.02, ult: 0.003, sprint: 0.04, switch: 0.01 };

function makeFuzzer(seed) {
  const r = makeRng(seed, 'fuzz');
  const mk = () => {
    const s = { mx: 0, mz: 0, stick: 0 };
    for (const k of BTN) { s[k] = 0; s[`${k}Gap`] = randInt(r, 0, 30); s[`${k}Mash`] = 0; }
    return s;
  };
  const humans = [mk(), mk()];
  const next = (s) => {
    const cmd = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false };
    if (s.stick <= 0) {
      const ang = rand(r) * Math.PI * 2;
      const mag = [0, 0.4, 1, 1][randInt(r, 0, 3)];
      s.mx = Math.sin(ang) * mag; s.mz = Math.cos(ang) * mag; s.stick = randInt(r, 5, 60);
    }
    s.stick--;
    cmd.mx = s.mx; cmd.mz = s.mz;
    for (const k of BTN) {
      if (s[k] > 0) { s[k]--; cmd[k] = true; continue; }
      if (s[`${k}Gap`] > 0) { s[`${k}Gap`]--; continue; }
      if (s[`${k}Mash`] > 0) { s[`${k}Mash`]--; s[k] = 0; cmd[k] = true; s[`${k}Gap`] = randInt(r, 1, 3); continue; }
      if (rand(r) < BTN_RATE[k] * 4) {
        if (rand(r) < 0.25) s[`${k}Mash`] = randInt(r, 3, 10);
        else s[k] = randInt(r, 1, 70) - 1;
        cmd[k] = true;
      } else s[`${k}Gap`] = randInt(r, 2, 40);
    }
    return cmd;
  };
  return () => [next(humans[0]), next(humans[1])];
}

const NEUTRAL = Object.freeze({ mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false });
const press = (over) => ({ ...NEUTRAL, ...over });

/** 버튼 계약의 한 장면: 사람 하나(팀 0, 조종 선수 2)와 아무것도 하지 않는 AI. */
function contractScene(sim, o, setup) {
  const m = sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed: o.seed, headless: true, debug: true, humans: [{ team: 0, device: 'script' }], options: { autoSwitch: 'off' } });
  for (let i = 0; i < 400 && m.phase !== 'play'; i++) sim.step(m, [NEUTRAL]);
  setup(m);
  sim.step(m, [NEUTRAL]);
  sim.step(m, [NEUTRAL]);
  return m;
}

/** 입력 열을 넣고 사건을 { tick(열의 몇째 틱, 1부터), ev } 로 모은다. */
function feed(sim, m, seq, extra = 0) {
  const out = [];
  const errs = [];
  for (let i = 0; i < seq.length + extra; i++) {
    sim.step(m, [seq[i] || NEUTRAL]);
    for (const ev of m.events) {
      out.push({ k: i + 1, ev });
      for (const e of checkEvent(ev, m)) errs.push(`${ev.type}: ${e}`);
    }
  }
  return { out, errs };
}

function repeat(cmd, n) { const a = []; for (let i = 0; i < n; i++) a.push(cmd); return a; }

function contractCases(o, specialsIsFallback) {
  const ME = 2;
  const awayFrom = (m) => {
    const sim = m.__sim;
    sim.debugScenario(m, { type: 'place', player: 4, x: -16, z: -12, yaw: 0 });
    sim.debugScenario(m, { type: 'give', player: 4 });
  };
  return [
    {
      name: '공을 가짐 · a 1틱 → 땅볼 패스',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: -6, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'place', player: 3, x: 2, z: 0, yaw: -Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: ME });
      },
      seq: [press({ a: true })], extra: 10,
      expect: (r) => { const p = r.out.find((x) => x.ev.type === 'pass' && x.ev.by === ME); return p && p.k <= 10 && p.ev.kind === 'ground' ? null : `pass ${p ? `${p.ev.kind}@${p.k}` : '없음'}`; },
    },
    {
      name: `공을 가짐 · a ${BALANCE.input.passHoldTicks}틱 → 로빙 · 스루`,
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: -10, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'place', player: 3, x: 6, z: 4, yaw: -Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: ME });
      },
      seq: repeat(press({ a: true }), BALANCE.input.passHoldTicks), extra: 12,
      expect: (r) => { const p = r.out.find((x) => x.ev.type === 'pass' && x.ev.by === ME); return p && (p.ev.kind === 'lob' || p.ev.kind === 'through') ? null : `pass ${p ? p.ev.kind : '없음'}`; },
    },
    {
      name: '공을 가짐 · 상대 진영 · b 30틱 → 슛',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: 8, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: ME });
      },
      seq: repeat(press({ b: true }), 30), extra: 20,
      expect: (r) => {
        const s = r.out.find((x) => x.ev.type === 'shot' && x.ev.by === ME);
        const want = 30 / BALANCE.shot.chargeMaxTicks;
        return s && Math.abs(s.ev.charge - want) <= 0.05 ? null : `shot ${s ? `charge ${fmt(s.ev.charge, 3)} (기대 ${fmt(want, 3)})` : '없음'}`;
      },
    },
    {
      name: '공을 가짐 · b 를 떼지 않음 → 자동 발사',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: 8, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: ME });
      },
      seq: repeat(press({ b: true }), BALANCE.shot.autoReleaseTicks + 20), extra: 0,
      expect: (r) => {
        const s = r.out.find((x) => x.ev.type === 'shotCharged' && x.ev.stage === 'auto');
        const want = BALANCE.shot.autoReleaseTicks;
        return s && Math.abs(s.k - want) <= 1 ? null : `shotCharged auto ${s ? `@${s.k} (기대 ${want})` : '없음'}`;
      },
    },
    {
      name: '공 없음 · 상대 2 m 앞 · a 세 번 → 3연타',
      setup: (m) => {
        awayFrom(m);
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: -6, z: 6, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'place', player: 7, x: -4, z: 6, yaw: -Math.PI / 2 });
      },
      seq: [press({ a: true }), ...repeat(NEUTRAL, 8), press({ a: true }), ...repeat(NEUTRAL, 8), press({ a: true })], extra: 30,
      expect: (r) => {
        const sw = r.out.filter((x) => x.ev.type === 'swing' && x.ev.by === ME).map((x) => x.ev.chain);
        return sw.length === 3 && sw[0] === 0 && sw[1] === 1 && sw[2] === 2 ? null : `swing chain [${sw.join(',')}]`;
      },
    },
    {
      name: '공 없음 · c 1틱 → 구르기',
      setup: (m) => { awayFrom(m); m.__sim.debugScenario(m, { type: 'place', player: ME, x: -6, z: 6, yaw: Math.PI / 2 }); },
      seq: [press({ c: true })], extra: 10,
      expect: (r) => { const d = r.out.find((x) => x.ev.type === 'dodge' && x.ev.by === ME); return d && d.ev.kind === 'roll' ? null : `dodge ${d ? d.ev.kind : '없음'}`; },
    },
    {
      name: '기력 1 · 공을 가짐 · 상대 진영 · s 1틱 → 필살기',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: 8, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: ME });
        m.__sim.debugScenario(m, { type: 'ki', team: 0, value: 1.5 });
      },
      seq: [press({ s: true })], extra: 40,
      expect: (r) => {
        if (specialsIsFallback) { const d = r.out.find((x) => x.ev.type === 'specialDenied' && x.ev.by === ME); return d && d.ev.reason === 'none' ? null : `specialDenied ${d ? d.ev.reason : '없음'}`; }
        const c = r.out.find((x) => x.ev.type === 'special' && x.ev.phase === 'cutin' && x.ev.by === ME);
        return c ? null : 'special cutin 없음';
      },
    },
    {
      // PLAY3 2.8: 사람의 수비 필살기는 기력 0.7
      name: '기력 0.75 · 공 없음 · 공 가진 상대 5 m 앞 · s 1틱 → 수비 필살기',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: -8, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'place', player: 7, x: -3, z: 0, yaw: -Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: 7 });
        for (const p of m.players) if (p.team === 0) p.ki = 0.75;
      },
      seq: [press({ s: true })], extra: 40,
      expect: (r) => {
        const d = r.out.find((x) => x.ev.type === 'specialDenied' && x.ev.by === ME);
        if (specialsIsFallback) return d && d.ev.reason === 'none' ? null : `specialDenied ${d ? d.ev.reason : '없음'}`;
        const c = r.out.find((x) => x.ev.type === 'special' && x.ev.phase === 'cutin' && x.ev.by === ME);
        return c && c.ev.kind === 'defense' ? null : `special cutin ${c ? c.ev.kind : '없음'}, 거부 ${d ? d.ev.reason : '없음'}`;
      },
    },
    {
      name: '공 없음 · Shift+J 제자리 → 어깨치기',
      setup: (m) => {
        awayFrom(m);
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: -6, z: 6, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'place', player: 7, x: -4, z: 6.4, yaw: -Math.PI / 2 });
      },
      seq: [press({ sprint: true, a: true }), press({ sprint: true })], extra: 30,
      expect: (r) => {
        const sw = r.out.find((x) => x.ev.type === 'swing' && x.ev.by === ME);
        const hit = r.out.find((x) => x.ev.type === 'hit' && x.ev.attacker === ME);
        return sw && sw.ev.kind === 'barge' && hit && hit.ev.kind === 'barge' ? null : `swing ${sw ? sw.ev.kind : '없음'} hit ${hit ? hit.ev.kind : '없음'}`;
      },
    },
    {
      name: '수동(off) · 패스 → 자동 전환 없음',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: ME, x: -6, z: 0, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'place', player: 3, x: 2, z: 0, yaw: -Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: ME });
      },
      seq: [press({ a: true })], extra: 40,
      expect: (r) => {
        const p = r.out.find((x) => x.ev.type === 'pass' && x.ev.by === ME);
        const s = r.out.find((x) => x.ev.type === 'switchPlayer' && x.ev.team === 0);
        return p && !s ? null : `pass ${p ? p.ev.kind : '없음'}, switchPlayer ${s ? `${s.ev.why}→${s.ev.to}` : '없음'}`;
      },
    },
    {
      name: '사람 팀 · 공이 동료에게 · switch 1틱 → 수동 전환',
      setup: (m) => {
        m.__sim.debugScenario(m, { type: 'place', player: 3, x: -2, z: -5, yaw: Math.PI / 2 });
        m.__sim.debugScenario(m, { type: 'give', player: 3 });
      },
      seq: [press({ switch: true })], extra: 4,
      expect: (r) => { const s = r.out.find((x) => x.ev.type === 'switchPlayer' && x.ev.team === 0); return s && s.ev.auto === false ? null : `switchPlayer ${s ? `auto ${s.ev.auto}` : '없음'}`; },
    },
  ];
}

function suiteInputs(R, S, o, L2) {
  // (가) 흔들기
  const N = 20;
  let done = 0; let failed = 0;
  for (let i = 0; i < N; i++) {
    const cfg = pairing(i, o, L2);
    cfg.humans = [{ team: 0, device: 'script' }, { team: 1, device: 'script' }];
    const fuzz = makeFuzzer(cfg.seed);
    const res = runChecked(S.sim, cfg, o, () => fuzz());
    if (res.fail) { failed++; failLine(R, 'inputs', S.sim, res, cfg, o, '-fuzz'); } else done++;
  }
  R.check('inputs', 'fuzz', failed ? 'FAIL' : 'PASS', done, N, '', `흔들기 ${done}/${N} 끝남 (사람 둘, makeRng(seed,'fuzz'))`);
  // (나) 버튼 계약
  const sim = makeSim({ ai: IdleAI, specials: S.specials });
  const cases = contractCases(o, S.specialsIsFallback);
  let ok = 0;
  for (const c of cases) {
    let why;
    try {
      const m = contractScene(sim, o, (mm) => { Object.defineProperty(mm, '__sim', { value: sim, enumerable: false }); c.setup(mm); });
      const r = feed(sim, m, c.seq, c.extra);
      why = r.errs.length ? `사건 형식: ${r.errs.slice(0, 2).join('; ')}` : c.expect(r);
    } catch (e) {
      why = `던짐: ${e.message}`;
    }
    if (why) R.check('inputs', c.name, 'FAIL', null, null, why, `버튼 계약 — ${c.name}: ${why}`);
    else ok++;
  }
  R.check('inputs', 'contract', ok === cases.length ? 'PASS' : 'FAIL', ok, cases.length, '', `버튼 계약 ${ok}/${cases.length}`);
}

// ── equiv ──────────────────────────────────────────────────────────────────────

function worldView(m) {
  return { score: m.score, players: m.players, ball: m.ball, rngSim: m.rng.sim, rngAi: m.rng.ai };
}

function runEquivVariant(sim, cfg, skipCine) {
  const m = sim.createMatch(cfg);
  const points = [];
  const opts = { skipCine };
  const cap = (2 * m.cfg.halfTicks + M.golden.noGkAtTicks + 3600) * 6;
  while (m.phase !== 'ended' && m.tick < cap) {
    sim.step(m, [], opts);
    for (const ev of m.events) {
      const kickoff = ev.type === 'whistle' && ev.kind === 'kickoff';
      const leave = ev.type === 'phase' && ev.prev === 'play';
      if (kickoff || leave) { points.push({ what: kickoff ? 'kickoff' : `leave->${ev.phase}`, hash: worldHash(m), view: JSON.stringify(worldView(m)) }); break; }
    }
  }
  return { points, ended: m.phase === 'ended' };
}

function suiteEquiv(R, S, o, L2) {
  const variants = [
    { name: '① headless', over: { headless: true }, skip: false },
    { name: '② cutin full + intro', over: { headless: false, options: { cutin: 'full', intro: true } }, skip: false },
    { name: '③ cutin short', over: { headless: false, options: { cutin: 'short' } }, skip: false },
    { name: '④ cutin off + skipCine', over: { headless: false, options: { cutin: 'off' } }, skip: true },
  ];
  let total = 0; let bad = 0;
  for (let i = 0; i < o.equiv; i++) {
    const base = pairing(i, o, L2);
    const runs = variants.map((v) => {
      const cfg = { ...base, ...v.over, options: { ...base.options, ...(v.over.options || {}) } };
      return runEquivVariant(S.sim, cfg, v.skip);
    });
    const ref = runs[0];
    let diverged = null;
    for (let vi = 1; vi < runs.length && !diverged; vi++) {
      const r = runs[vi];
      if (!r.ended) { diverged = { vi, at: -1, msg: '끝나지 않음' }; break; }
      const n = Math.max(ref.points.length, r.points.length);
      for (let k = 0; k < n; k++) {
        const a = ref.points[k]; const b = r.points[k];
        if (!a || !b || a.hash !== b.hash || a.what !== b.what) { diverged = { vi, at: k, a, b }; break; }
      }
    }
    total += ref.points.length;
    if (diverged) {
      bad++;
      const d = diverged;
      let detail = d.msg || '';
      if (d.a && d.b) {
        const diffs = diffMatch(JSON.parse(d.a.view), JSON.parse(d.b.view), 6).map((x) => `${x.path}: ${JSON.stringify(x.a)} ≠ ${JSON.stringify(x.b)}`);
        detail = `확인점 #${d.at} (${d.a.what}) ${variants[0].name}=${d.a.hash} ${variants[d.vi].name}=${d.b.hash} — ${diffs.join(' · ')}`;
      } else if (d.at >= 0) detail = `확인점 #${d.at} 의 수가 다름 (${ref.points.length} vs ${runs[d.vi].points.length})`;
      R.check('equiv', `seed ${base.seed}`, 'FAIL', null, null, detail, `seed=${base.seed} ${variants[d.vi].name} 가 갈라짐 — ${detail}`);
    }
  }
  R.check('equiv', 'all', bad ? 'FAIL' : 'PASS', o.equiv - bad, o.equiv, '', `시드 ${o.equiv} × 변형 4 · 확인점 ${total}${bad ? ` · 갈라진 시드 ${bad}` : ''}`);
}

// ── determinism ────────────────────────────────────────────────────────────────

function runHashes(sim, cfg, mode, other) {
  let m = sim.createMatch(cfg);
  const o2 = other ? sim.createMatch(other) : null;
  const hashes = [];
  const swapAt = m.cfg.halfTicks;
  while (m.phase !== 'ended') {
    sim.step(m, []);
    if (o2 && o2.phase !== 'ended') sim.step(o2, []);
    if (mode === 'C' && m.tick === swapAt) m = sim.deserialize(sim.serialize(m));
    if (m.tick % 600 === 0) hashes.push(sim.hashMatch(m));
  }
  hashes.push(sim.hashMatch(m));
  return { hashes, summary: hex8(JSON.stringify(sim.summarize(m))) };
}

function suiteDeterminism(R, S, o, L2) {
  const fps = [];
  let bad = 0;
  for (let i = 0; i < o.determinism; i++) {
    const cfg = pairing(i, o, L2);
    const other = pairing(i + 1000, o, L2);
    other.seed = cfg.seed + 7919;
    const A = runHashes(S.sim, cfg, 'A');
    const runs = { B: runHashes(S.sim, cfg, 'B'), C: runHashes(S.sim, cfg, 'C'), D: runHashes(S.sim, cfg, 'D', other) };
    const wrong = [];
    for (const k of ['B', 'C', 'D']) {
      const r = runs[k];
      const at = A.hashes.findIndex((h, j) => r.hashes[j] !== h);
      if (at >= 0 || r.hashes.length !== A.hashes.length) wrong.push(`${k} 가 ${at >= 0 ? at * 600 : '끝'}틱 근처에서 다름`);
      else if (r.summary !== A.summary) wrong.push(`${k} summaryHash ${r.summary} ≠ ${A.summary}`);
    }
    if (wrong.length) { bad++; R.check('determinism', `seed ${cfg.seed}`, 'FAIL', null, null, wrong.join('; '), `seed=${cfg.seed} — ${wrong.join('; ')}`); }
    fps.push(`${cfg.seed}:${A.summary}`);
  }
  R.check('determinism', 'all', bad ? 'FAIL' : 'PASS', o.determinism - bad, o.determinism, fps.join(' '), `시드 ${o.determinism} · summaryHash ${fps.join(' ')}`);
}

// ── physics (GDD 18장) ─────────────────────────────────────────────────────────

function loadGdd18() {
  return JSON.parse(readFileSync(join(ROOT, 'tools', 'simtest', 'gdd18.json'), 'utf8'));
}

/** 측정용 장면: 사람 0(또는 1), 아무것도 하지 않는 AI. 선수는 두 구석(팀 0 왼쪽 아래 · 팀 1 오른쪽 위)으로, 공은 멈춰 둔다. */
function labMatch(sim, pitch, o, humans = []) {
  const m = sim.createMatch({ home: 'kor', away: 'fra', pitch, seed: o.seed, headless: true, humans, options: { hazards: false, autoSwitch: 'off' } });
  const idle = humans.map(() => NEUTRAL);
  for (let i = 0; i < 400 && m.phase !== 'play'; i++) sim.step(m, idle);
  for (const p of m.players) {
    const k = p.id % 5;
    const x = p.team === 0 ? -21 + 1.4 * k : 21 - 1.4 * k;
    sim.debugScenario(m, { type: 'place', player: p.id, x, z: p.team === 0 ? 12.8 : -12.8, yaw: 0 });
  }
  sim.debugScenario(m, { type: 'ball', x: 0, y: BALANCE.ball.radius, z: 0, vx: 0, vy: 0, vz: 0 });
  sim.step(m, idle);
  return m;
}

function stepLab(sim, m, inputs) {
  m.ball.noTouch = 0;
  sim.step(m, inputs || []);
}

function freeBall(sim, m, s) {
  sim.debugScenario(m, { type: 'ball', ...s });
  stepLab(sim, m);
  if (s.wx || s.wy || s.wz) { m.ball.wx = s.wx || 0; m.ball.wy = s.wy || 0; m.ball.wz = s.wz || 0; }
}

function measureRoll(sim, pitch, o) {
  const m = labMatch(sim, pitch, o);
  // 펜스에 닿지 않도록 대각선 (-20.5, -12.5) → (20.5, 12.5) 로 굴린다 (48 m)
  const ux = 41 / Math.hypot(41, 25); const uz = 25 / Math.hypot(41, 25);
  freeBall(sim, m, { x: -20.5, y: BALANCE.ball.radius, z: -12.5, vx: 12 * ux, vy: 0, vz: 12 * uz });
  let path = 0; let t = 0; let px = m.ball.x; let pz = m.ball.z;
  while (t < 1500) {
    stepLab(sim, m); t++;
    const b = m.ball;
    path += Math.hypot(b.x - px, b.z - pz); px = b.x; pz = b.z;
    if (b.mode !== 'free' || Math.hypot(b.vx, b.vz) < 1e-3) break;
  }
  return [path, (t + 1) / 60];
}

function measureDrop(sim, pitch, o) {
  const m = labMatch(sim, pitch, o);
  freeBall(sim, m, { x: -10, y: 3, z: 10, vx: 0, vy: 0, vz: 0 });
  let bounces = 0; let peak = 0; let t = 0;
  while (t < 900) {
    stepLab(sim, m); t++;
    for (const ev of m.events) if (ev.type === 'ballBounce') bounces++;
    if (bounces === 1) peak = Math.max(peak, m.ball.y - m.ball.r * m.ball.scale);
    if (m.ball.rolling && bounces > 0) break;
  }
  return [peak, bounces];
}

function measureGround(sim, pitch, o, d) {
  const m = labMatch(sim, pitch, o);
  const passMax5 = statLerp(BALANCE.pass.ground.speedMax, 5);
  const v0 = groundPassSpeed(m, d, BALANCE.pass.ground.arriveSpeed, passMax5);
  const x0 = -15;
  freeBall(sim, m, { x: x0, y: BALANCE.ball.radius, z: 10, vx: v0, vy: 0, vz: 0 });
  let t = 1; let prevX = m.ball.x; let prevV = Math.hypot(m.ball.vx, m.ball.vz);
  while (t < 900) {
    stepLab(sim, m); t++;
    const b = m.ball; const v = Math.hypot(b.vx, b.vz);
    if (b.x - x0 >= d) {
      const f = (x0 + d - prevX) / Math.max(1e-9, b.x - prevX);
      return { v0, arrive: prevV + (v - prevV) * f, time: (t - 1 + f) / 60 };
    }
    if (v < 1e-3) return { v0, deadAt: b.x - x0 };
    prevX = b.x; prevV = v;
  }
  return { v0, deadAt: m.ball.x - x0 };
}

function measureLob(sim, pitch, o) {
  const m = labMatch(sim, pitch, o);
  const theta = BALANCE.pass.lob.angle;
  const v = lobPassSpeed(m, 16, theta);
  const x0 = -15;
  const r = BALANCE.ball.radius;
  freeBall(sim, m, { x: x0, y: r, z: 10, vx: v * Math.cos(theta), vy: v * Math.sin(theta), vz: 0, wx: 0, wy: 0, wz: BALANCE.pass.lob.backspin });
  let t = 1; let land = null; let air = null; let top = 0;
  while (t < 1500) {
    stepLab(sim, m); t++;
    const b = m.ball;
    top = Math.max(top, b.y);
    if (land === null) for (const ev of m.events) if (ev.type === 'ballBounce') { land = ev.x - x0; air = t / 60; }
    if (land !== null && Math.hypot(b.vx, b.vz) < 1e-3 && b.grounded) break;
  }
  return [v, land, air, top, m.ball.x - x0];
}

function measureLaunched(sim, pitch, o) {
  const m = labMatch(sim, pitch, o);
  sim.debugScenario(m, { type: 'place', player: 2, x: -6, z: 6, yaw: Math.PI / 2 });
  sim.debugScenario(m, { type: 'place', player: 7, x: -5, z: 6, yaw: -Math.PI / 2 });
  stepLab(sim, m);
  sim.debugScenario(m, { type: 'hit', attacker: 2, victim: 7, kind: 'roundhouse' });
  const v = m.players[7];
  let top = 0; let t = 0; let airborne = 0;
  while (t < 300) {
    stepLab(sim, m); t++;
    // 체공은 그 선수의 시간으로 센다 (국소 히트스톱 동안은 공중에 멈춰 있다)
    if (v.y > 1e-4) { airborne += v.ts; top = Math.max(top, v.y); } else if (airborne > 0) break;
  }
  return [top, airborne / 60];
}

function measureBarge(sim, pitch, o) {
  const m = labMatch(sim, pitch, o);
  sim.debugScenario(m, { type: 'place', player: 2, x: -6, z: 6, yaw: Math.PI / 2 });
  sim.debugScenario(m, { type: 'place', player: 7, x: -5, z: 6, yaw: -Math.PI / 2 });
  stepLab(sim, m);
  const v = m.players[7];
  sim.debugScenario(m, { type: 'hit', attacker: 2, victim: 7, kind: 'barge' });
  stepLab(sim, m);
  const x0 = v.x; const z0 = v.z;
  for (let t = 0; t < 240; t++) { stepLab(sim, m); if (Math.hypot(v.vx, v.vz) < 0.02 && t > 2) break; }
  return Math.hypot(v.x - x0, v.z - z0);
}

function measureTackle(sim, pitch, o) {
  const m = labMatch(sim, pitch, o, [{ team: 0, device: 'script' }]);
  const me = m.teams[0].ctrl;
  sim.debugScenario(m, { type: 'place', player: me, x: -6, z: 6, yaw: Math.PI / 2 });
  stepLab(sim, m, [NEUTRAL]);
  const p = m.players[me];
  let x0 = null; let z0 = null;
  for (let t = 0; t < 200; t++) {
    stepLab(sim, m, [t === 0 ? press({ b: true }) : NEUTRAL]);
    if (p.state === 'slide' && x0 === null) { x0 = p.px; z0 = p.pz; }
    if (x0 !== null && p.state !== 'slide') break;
  }
  return x0 === null ? 0 : Math.hypot(p.x - x0, p.z - z0);
}

function measureShotHeight(sim, pitch, o, stat, charge, d) {
  const m = labMatch(sim, pitch, o);
  const shotMax = statLerp(BALANCE.shot.speedMax, stat);
  const s = solveShot(m, d, charge, shotMax, false, false);
  const r = BALANCE.ball.radius;
  const x0 = L - d;
  freeBall(sim, m, { x: x0, y: r, z: 0, vx: s.v * Math.cos(s.theta), vy: s.v * Math.sin(s.theta), vz: 0 });
  let prev = { x: m.ball.x, y: m.ball.y };
  for (let t = 0; t < 300; t++) {
    stepLab(sim, m);
    const b = m.ball;
    if (b.x >= L) { const f = (L - prev.x) / Math.max(1e-9, b.x - prev.x); return prev.y + (b.y - prev.y) * f; }
    if (b.mode !== 'free' || (Math.hypot(b.vx, b.vz) < 1e-3)) return null;
    prev = { x: b.x, y: b.y };
  }
  return null;
}

function near(got, want, kind) {
  if (got === null || got === undefined || !Number.isFinite(got)) return false;
  if (kind === 'time') return Math.abs(got - want) * 60 <= 3 + 1e-6;
  if (kind === 'count') return Math.abs(got - want) <= 1;
  return Math.abs(got - want) <= Math.max(0.05 * Math.abs(want), 0.15) + 1e-6;
}

function suitePhysics(R, S, o, L2) {
  const G = loadGdd18();
  const sim = makeSim({ ai: IdleAI, specials: S.specials });
  for (const pitch of L2.pitches) {
    const want = G.pitches[pitch];
    if (!want) continue;
    const rows = [];
    const add = (name, got, exp, kind) => rows.push({ name, got, exp, ok: near(got, exp, kind) });
    const roll = measureRoll(sim, pitch, o);
    add('roll12.dist', roll[0], want.roll12[0], 'dist'); add('roll12.time', roll[1], want.roll12[1], 'time');
    const drop = measureDrop(sim, pitch, o);
    add('drop3.rebound', drop[0], want.drop3[0], 'dist'); add('drop3.bounces', drop[1], want.drop3[1], 'count');
    for (const [key, d] of [['ground10', 10], ['ground18', 18]]) {
      const g = measureGround(sim, pitch, o, d);
      const w = want[key];
      if (Array.isArray(w)) {
        add(`${key}.v0`, g.v0, w[0], 'dist');
        add(`${key}.arrive`, g.arrive === undefined ? null : g.arrive, w[1], 'dist');
        add(`${key}.time`, g.time === undefined ? null : g.time, w[2], 'time');
      } else {
        add(`${key}.v0`, g.v0, w.v0, 'dist');
        add(`${key}.deadAt`, g.deadAt === undefined ? null : g.deadAt, w.deadAt, 'dist');
      }
    }
    const lob = measureLob(sim, pitch, o);
    ['v0', 'land', 'air', 'top', 'stop'].forEach((k, i) => add(`lob16.${k}`, lob[i], want.lob16[i], k === 'air' ? 'time' : 'dist'));
    const la = measureLaunched(sim, pitch, o);
    add('launched.height', la[0], want.launched[0], 'dist'); add('launched.air', la[1], want.launched[1], 'time');
    add('tackle', measureTackle(sim, pitch, o), want.tackle, 'dist');
    add('barge', measureBarge(sim, pitch, o), want.barge, 'dist');
    const bad = rows.filter((x) => !x.ok);
    const detail = bad.map((x) => `${x.name} ${x.got === null ? '-' : fmt(x.got, 2)} (표 ${fmt(x.exp, 2)})`).join(' · ');
    R.check('physics', pitch, bad.length ? 'WARN' : 'PASS', rows.length - bad.length, rows.length, detail, `${pitch} 18.1 ${rows.length - bad.length}/${rows.length}${bad.length ? ` — ${detail}` : ''}`);
  }
  // 18.2 슛 높이
  const SHT = G.shotHeights;
  if (L2.pitches.includes(SHT.pitch)) {
    const bad = []; let n = 0;
    for (const row of SHT.rows) {
      SHT.distances.forEach((d, i) => {
        n++;
        const h = measureShotHeight(sim, SHT.pitch, o, row.shot, row.charge, d);
        if (!near(h, row.heights[i], 'dist')) bad.push(`슛${row.shot}/${row.charge}@${d}m ${h === null ? '-' : fmt(h, 2)} (표 ${row.heights[i]})`);
      });
    }
    R.check('physics', 'shotHeights', bad.length ? 'WARN' : 'PASS', n - bad.length, n, bad.join(' · '), `18.2 슛 높이 ${n - bad.length}/${n}${bad.length ? ` — ${bad.join(' · ')}` : ''}`);
  }
  if (L2.pitches.includes('moon')) {
    const out = [];
    for (const row of SHT.rows.filter((r) => r.charge >= 0.9)) for (const d of SHT.distances) {
      const h = measureShotHeight(sim, 'moon', o, row.shot, row.charge, d);
      if (h === null || h < SHT.moonRange[0] - 0.15 || h > SHT.moonRange[1] + 0.15) out.push(`슛${row.shot}/${row.charge}@${d}m ${h === null ? '-' : fmt(h, 2)}`);
    }
    R.check('physics', 'moonShots', out.length ? 'WARN' : 'PASS', out.length, 0, out.join(' · '), `18.2 달의 슛 높이 ${SHT.moonRange[0]}–${SHT.moonRange[1]} m${out.length ? ` — 벗어남: ${out.join(' · ')}` : ''}`);
  }
  // 18.3 필살 슛의 시간
  if (S.specialsIsFallback) R.check('physics', 'specialTimes', 'SKIP', null, null, 'stub', '18.3 필살 슛 시간 — 필살기가 대역(FallbackSpecials)이라 건너뜀');
  else {
    const res = measureSpecialTimes(S.sim, G.specialTimes, o);
    R.check('physics', 'specialTimes', res.bad.length || res.n < Object.keys(G.specialTimes.ticks).length ? 'FAIL' : 'PASS', res.n - res.bad.length, res.n, res.bad.join(' · '), `18.3 필살 슛 시간 ${res.n - res.bad.length}/${res.n}${res.bad.length ? ` — ${res.bad.join(' · ')}` : ''}`);
  }
}

/** 원형마다 한 필살 슛: release 에서 공이 판정면(골라인)에 닿을 때까지의 실제 틱을 표의 거리 보간과 견준다 (±tolerance, PLAY3 3.3). */
function measureSpecialTimes(sim, table, o) {
  const teams = listTeams().map((t) => t.id);
  const byArch = new Map();
  for (const { id, team } of specialsCatalogue()) {
    const sp = getSpecial(id);
    if (sp.kind !== 'shot' || !table.ticks[sp.archetype]) continue;
    const cur = byArch.get(sp.archetype);
    if (!cur || Math.abs(sp.power - table.power) < Math.abs(getSpecial(cur.id).power - table.power)) byArch.set(sp.archetype, { id, team });
  }
  const bad = []; let n = 0;
  for (const [arch, { id, team }] of byArch) {
    n++;
    const away = teams[(teams.indexOf(team) + 1) % teams.length];
    const m = sim.createMatch({ home: team, away, seed: o.seed, headless: true, humans: [] });
    sim.debugScenario(m, { type: 'special', id });
    let rel = -1; let relX = 0; let got = null;
    for (let t = 0; t < 1200 && got === null && m.phase !== 'ended'; t++) {
      sim.step(m, []);
      for (const ev of m.events) if (ev.type === 'special' && ev.id === id && ev.phase === 'release') { rel = m.simTick; relX = ev.x; }
      if (rel >= 0 && (Math.abs(m.ball.x) >= L - F.goal.depth * 0 || (m.ball.sp && m.ball.sp.stage === 'clash'))) got = m.simTick - rel;
    }
    if (got === null) { bad.push(`${arch} 측정 못함`); continue; }
    const dist = L - Math.abs(relX);
    const D = table.distances; const T = table.ticks[arch];
    let i = 0;
    while (i < D.length - 2 && dist > D[i + 1]) i++;
    const exp = T[i] + ((T[i + 1] - T[i]) * (dist - D[i])) / (D[i + 1] - D[i]);
    if (Math.abs(got - exp) > exp * table.tolerance) bad.push(`${arch} ${fmt(dist, 1)}m ${got}틱 (표 ${fmt(exp, 1)})`);
  }
  return { bad, n };
}

// ── perf ───────────────────────────────────────────────────────────────────────

function timedFns(mod, fns, store) {
  const out = {};
  for (const f of Object.getOwnPropertyNames(mod)) {
    if (typeof mod[f] !== 'function') continue;
    if (!fns.includes(f)) { out[f] = mod[f]; continue; }
    const fn = mod[f];
    const arr = store[f] = [];
    out[f] = (...args) => {
      const t0 = process.hrtime.bigint();
      const r = fn(...args);
      arr.push(Number(process.hrtime.bigint() - t0) / 1000);
      return r;
    };
  }
  return out;
}

function stats(arr) {
  if (!arr || !arr.length) return { avg: 0, p99: 0, max: 0, n: 0 };
  const s = Float64Array.from(arr).sort();
  let sum = 0; for (const v of arr) sum += v;
  return { avg: sum / arr.length, p99: s[Math.min(s.length - 1, Math.floor(s.length * 0.99))], max: s[s.length - 1], n: arr.length };
}

function suitePerf(R, S, o, L2) {
  let ticks = 0;
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 4; i++) {
    const cfg = { ...pairing(i, o, L2), debug: false };
    const m = S.sim.createMatch(cfg);
    while (m.phase !== 'ended') { S.sim.step(m, []); ticks++; }
  }
  const sec = Number(process.hrtime.bigint() - t0) / 1e9;
  const tps = ticks / sec;
  const perf = { ticks, seconds: Number(fmt(sec, 3)), tps: Math.round(tps), usPerTick: Number(fmt((sec * 1e6) / ticks, 2)) };
  R.check('perf', 'tps', tps >= o.minTps ? 'PASS' : 'FAIL', Math.round(tps), o.minTps, '', `${Math.round(tps)} 틱/초 (경기 4판 ${ticks}틱 ${fmt(sec, 2)}초 · 평균 ${fmt((sec * 1e6) / ticks, 1)} µs/틱, 기준 ${o.minTps})`);
  if (o.profile) {
    const warm = S.sim.createMatch({ ...pairing(0, o, L2), debug: false, halfSeconds: 10 });
    while (warm.phase !== 'ended') S.sim.step(warm, []);
    const store = {};
    const ai = timedFns(S.ai, ['thinkAI'], store);
    const sp = timedFns(S.specials, ['updateSpecials', 'onCineStart', 'onCineTick', 'onCineEnd'], store);
    const sim = makeSim({ ai, specials: sp });
    const stepT = [];
    for (let i = 0; i < 4; i++) {
      const m = sim.createMatch({ ...pairing(i, o, L2), debug: false });
      while (m.phase !== 'ended') {
        const a = process.hrtime.bigint();
        sim.step(m, []);
        stepT.push(Number(process.hrtime.bigint() - a) / 1000);
      }
    }
    const st = stats(stepT); const th = stats(store.thinkAI);
    const spAll = [].concat(store.updateSpecials || [], store.onCineStart || [], store.onCineTick || [], store.onCineEnd || []);
    const ss = stats(spAll);
    perf.profile = { step: st, thinkAI: th, specials: ss };
    const judge = (name, s, avgMax, worstMax) => {
      const ok = s.avg <= avgMax && s.max <= worstMax;
      R.check('perf', name, ok ? 'PASS' : 'WARN', Number(fmt(s.avg, 2)), avgMax, `p99 ${fmt(s.p99, 1)} max ${fmt(s.max, 1)}`,
        `${name} 평균 ${fmt(s.avg, 2)} µs · p99 ${fmt(s.p99, 1)} · 최대 ${fmt(s.max, 1)} (한도 평균 ${avgMax} · 최악 ${worstMax})`);
    };
    judge('step', st, 60, 1500);
    judge('thinkAI', th, 10, 200);
    judge('updateSpecials+onCine', ss, 8, 300);
  }
  R.rep.perf = perf;
}

// ── controls ───────────────────────────────────────────────────────────────────
// 조작 증명 (GAMEPLAY_SPEC §2.10 · §3.8 · §4.5): 선수 전환 방식 · 패스 방향 보조 · 크로스와 헤딩 · 태클. tools/simtest/controls_proof.mjs 를
// 그대로 부른다 (진짜 AI + 진짜 필살기, --stub 과 상관없이). 'all' 에 들고 기본 묶음에는 없다.

function suiteControls(R, o) {
  const C = runControlsSync({ quiet: true });
  for (const line of C.lines) {
    const m = /^\s+(PASS|FAIL)\s+(\S+)\s+(.*)$/.exec(line);
    if (m) R.check('controls', m[2], m[1], null, null, m[3], `${m[2]} ${o.quiet ? m[3].slice(0, 160) : m[3]}`);
  }
  R.check('controls', 'summary', C.fail ? 'FAIL' : 'PASS', C.pass, C.pass + C.fail, '', `조작 증명 ${C.pass}/${C.pass + C.fail} (${fmt(C.seconds, 1)}s)`);
}

// ── realism ────────────────────────────────────────────────────────────────────
// 팀 AI 의 축구다움 (GAMEPLAY_SPEC §6.2): tools/simtest/realism.mjs 를 그대로 부른다 (진짜 AI · 진짜 필살기, 팀 × 경기장 × 난이도 여덟 쌍을
// 돌려 가며 --matches 판). R* 는 범위 밖이면 FAIL, W* 는 WARN. 'all' 에 들고 기본 묶음에는 없다. --teams · --pitch · --diff 는 쓰지 않는다.

function suiteRealism(R, o) {
  const res = runRealismSync({ matches: o.matches, seed: o.seed, half: o.half });
  for (const c of res.checks) R.check('realism', c.name, c.status, c.value, c.target, '', c.text);
  R.check('realism', 'summary', res.fail ? 'FAIL' : 'PASS', res.checks.length - res.fail - res.warn, res.checks.length, '', `축구다움 ${res.checks.length - res.fail - res.warn}/${res.checks.length} (경기 ${res.matches}판, ${fmt(res.seconds, 1)}s)`);
}

// ── 바깥 파일 묶음 (football-2 0단계 C: pitchfit · ballphys · possession · shots) ──────────────────────────────
// tools/simtest/<이름>.mjs 가 없으면 SKIP. 있으면 그 모듈의 `export async function run(opts, ctx)` 를 부른다.
//   opts = 이 명령의 옵션 그대로 (matches · seed · half · teams · pitch · diff · hazards · targets · quiet · profile · debug · stub …)
//   ctx  = { check(name, status, value, target, text), note(text), sims, lists, root }
//          status 'PASS' | 'WARN' | 'FAIL' | 'SKIP' | 'INFO'. sims = { sim, ai, specials, aiIsFallback, specialsIsFallback } 이 명령이 만든 sim 묶음(buildSims), lists = 팀 · 경기장 · 난이도 목록.
//   돌려주는 값은 쓰지 않는다 (판정은 ctx.check 로만). 던진 예외는 그 묶음의 FAIL 'internal' 이 된다.
// 이 본문은 0단계 뒤에 고치지 않는다(FOOTBALL2 9.5) — 각 흐름은 자기 묶음 파일만 고친다.

async function suiteFile(R, S, o, L2, name) {
  const file = join(ROOT, 'tools', 'simtest', `${name}.mjs`);
  if (!existsSync(file)) {
    R.check(name, 'file', 'SKIP', null, null, 'missing', `${name} — tools/simtest/${name}.mjs 가 아직 없어 건너뜀`);
    return;
  }
  const mod = await import(pathToFileURL(file).href);
  if (typeof mod.run !== 'function') {
    R.check(name, 'file', 'FAIL', null, null, 'no run()', `${name} — tools/simtest/${name}.mjs 가 run(opts, ctx) 를 내보내지 않음`);
    return;
  }
  const ctx = {
    check: (n, status, value = null, target = null, text = '') => R.check(name, n, status, value, target, '', text || `${n} ${status}`),
    note: (text) => R.note(text),
    sims: S, lists: L2, root: ROOT,
  };
  await mod.run({ ...o }, ctx);
}

// ── 본체 ───────────────────────────────────────────────────────────────────────

async function main() {
  const o = parseArgs(process.argv.slice(2));
  await loadData();
  const L2 = resolveLists(o);
  const S = buildSims(o);
  const R = makeReport(o);
  const t0 = process.hrtime.bigint();
  process.stdout.write(`simtest  seed=${o.seeds ? o.seeds.join('/') : o.seed} matches=${o.matches} half=${o.half} suites=${o.suites.join(',')}  stub=${o.stub.length ? o.stub.join(',') : '-'}\n`);
  if (!o.stub.includes('ai') && S.aiIsFallback) R.note('ai 는 아직 첫날 자리 표시(FallbackAI)다');
  if (!o.stub.includes('specials') && S.specialsIsFallback) R.note('specials 는 아직 첫날 자리 표시(FallbackSpecials)다 — 원형 덮기 · specials suite 는 건너뛴다');
  const run = {
    data: () => suiteData(R),
    matches: () => suiteMatches(R, S, o, L2),
    specials: () => suiteSpecials(R, S, o),
    inputs: () => suiteInputs(R, S, o, L2),
    equiv: () => suiteEquiv(R, S, o, L2),
    determinism: () => suiteDeterminism(R, S, o, L2),
    physics: () => suitePhysics(R, S, o, L2),
    perf: () => suitePerf(R, S, o, L2),
    controls: () => suiteControls(R, o),
    realism: () => suiteRealism(R, o),
  };
  for (const f of FILE_SUITES) run[f] = () => suiteFile(R, S, o, L2, f);
  for (const s of o.suites) {
    try { await run[s](); } catch (e) {
      R.check(s, 'internal', 'FAIL', null, null, String(e && e.stack || e), `suite 안에서 예외: ${e && e.message}`);
    }
  }
  const sec = Number(process.hrtime.bigint() - t0) / 1e9;
  const c = R.counts();
  const result = c.fail ? 'FAIL' : 'PASS';
  process.stdout.write(`result ${result}${c.fail ? ` (fail ${c.fail}` : ' ('}${c.fail ? ', ' : ''}warn ${c.warn})  ${fmt(sec, 1)}s\n`);
  if (o.json) {
    R.rep.result = result;
    writeFileSync(o.json, JSON.stringify(R.rep, null, 1));
  }
  process.exitCode = c.fail ? 1 : 0;
}

main();
