// src/ui/tournament.js — 8강 컵의 진행 로직 (GDD 16.1, ARCHITECTURE 8.7 · 11.4 · 12.6절). 담당 ui (모드 로직).
//
// 화면이 없는 순수 로직이다. 컵 하나는 평범한 객체(Cup)이고 herokick.cup 에 그대로 저장된다 — 걸음마다 저장하면
// 새로 고친 뒤(경기 도중이라도) loadCup 으로 같은 자리에서 잇는다. 사람의 경기는 경기 장면에서 진짜로 하고(cupIntent),
// 다른 팀끼리의 경기는 화면 없는 실제 시뮬레이션(전·후반 60초)을 시드로 돌려 결과를 낸다 — 같은 컵 시드면 같은 결과.
//
//   Cup {
//     v: 1, kind: 'cup', seed: uint32, human: teamId, difficulty, halfSeconds, hazards: bool,
//     teams: [teamId ×8]                         시드로 섞은 대진 순서 (0–1, 2–3, … 이 8강의 짝)
//     rounds: [{ index, pitch, difficulty, fixtures: Fixture[] }]   8강 4 · 4강 2 · 결승 1
//     round: int                                 지금 라운드 (끝나면 rounds.length)
//     champion: teamId|null, recorded: bool      우승 팀 · 우승 기록을 남겼는가
//   }
//   Fixture { id: 'r0m0', round, slot, a: teamId|null, b: teamId|null, seed: uint32,
//             result: null | { score: [a 의 골, b 의 골], winner: teamId, golden, judged, mvp: heroId|null } }
//
// 시뮬레이션은 들여오지 않는다(타이틀까지 받는 양 — 17.4절 · check.mjs 의 size). 다른 경기를 돌리는 함수는 `sim` 을 인자로 받는다:
// src/sim/index.js 의 이름공간(createRunner · summarize 가 있는 객체). 화면은 장면 쪽에서 받은 것을 넘긴다.
// 계약과 다름: 2.2절은 tournament.js 가 src/sim/index.js 를 들여와도 된다고 하지만, 그러면 check.mjs 가 시뮬레이션 전체(약 0.5 MB)를
// 타이틀까지의 예산(1.2 MB)에 세어 넘친다. 그래서 들여오지 않고 주입받는다.

import { BALANCE, getTeam, getHero, listTeams, getPitch } from '../data/index.js';
import { DIFFICULTIES } from '../data/enums.js';
import { hashSeed, makeRng, rand, randPick, randInt } from '../core/rng.js';

const CUP = BALANCE.modes.cup;
const SAVE_KEY = 'cup';
const RECORDS_KEY = 'records';
const HALF_OPTIONS = (BALANCE.match.halfOptions || [60, 120, 180]).slice();
/** 화면 없는 경기 하나의 틱 상한 (골든골 판정이 200초에 끝내므로 넉넉한 안전판) */
const MAX_SIM_TICKS = 200000;

// ── 만들기 ─────────────────────────────────────────────────────────────────────

function teamIds() {
  return listTeams().map((x) => x.id);
}

function isTeam(id) {
  try { getTeam(id); return true; } catch { return false; }
}

function stepDifficulty(base, step) {
  const i = DIFFICULTIES.indexOf(base);
  return DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, Math.max(0, i) + (step | 0))];
}

/** 시드로 섞기 (Fisher–Yates, core/rng.js) */
function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(rng) * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

/** 라운드 이름의 열쇠 → BALANCE.modes.cup.rounds 의 글자 ('8강' · '4강' · '결승') */
export function roundName(index) {
  return CUP.rounds[index] || String(index + 1);
}

/**
 * 새 컵 (저장은 하지 않는다 — startCup 이 만들고 저장한다).
 * opts = { human: teamId (필수, 나라 팀 8개 중 하나), seed, difficulty: 'normal', halfSeconds: 120, hazards: true }
 * 대진은 시드로 섞는다. 경기장은 라운드마다 BALANCE.modes.cup.pitchPool 에서 시드로 고르고 결승은 finalPitch(달).
 * 난이도는 고른 것에서 라운드마다 difficultyStep 만큼 오른다(결승 한 단계, '전설'이 끝).
 */
export function createCup(opts = {}) {
  const human = opts.human;
  if (!isTeam(human)) throw new Error('cup: unknown team ' + human);
  const ids = teamIds();
  if (ids.length !== CUP.teams) throw new Error('cup: needs ' + CUP.teams + ' teams, data has ' + ids.length);
  const seed = typeof opts.seed === 'string' ? hashSeed(opts.seed) : (Number.isInteger(opts.seed) ? opts.seed >>> 0 : 1);
  const difficulty = DIFFICULTIES.includes(opts.difficulty) ? opts.difficulty : BALANCE.modes.quick.defaultDifficulty;
  const halfSeconds = HALF_OPTIONS.includes(opts.halfSeconds) ? opts.halfSeconds : BALANCE.modes.quick.defaultHalfSeconds;
  const teams = shuffle(ids, makeRng(seed, 'cup.draw'));

  // 결승이 아닌 라운드의 경기장: 결승 경기장(달)은 결승을 위해 남겨 둔다
  const pool = CUP.pitchPool.filter((p) => p !== CUP.finalPitch);
  const pitchRng = makeRng(seed, 'cup.pitch');
  const nRounds = CUP.rounds.length;
  const rounds = [];
  let size = CUP.teams / 2;
  for (let r = 0; r < nRounds; r++) {
    const last = r === nRounds - 1;
    const pitch = last ? CUP.finalPitch : randPick(pitchRng, pool);
    getPitch(pitch);
    const fixtures = [];
    for (let m = 0; m < size; m++) {
      const id = 'r' + r + 'm' + m;
      fixtures.push({
        id, round: r, slot: m,
        a: r === 0 ? teams[m * 2] : null,
        b: r === 0 ? teams[m * 2 + 1] : null,
        seed: hashSeed(seed + '/cup/' + id),
        result: null,
      });
    }
    rounds.push({ index: r, pitch, difficulty: stepDifficulty(difficulty, CUP.difficultyStep[r] || 0), fixtures });
    size = Math.max(1, size / 2);
  }
  return {
    v: 1, kind: 'cup', seed, human, difficulty, halfSeconds,
    hazards: opts.hazards !== false,
    teams, rounds, round: 0, champion: null, recorded: false,
  };
}

/** 새 컵을 만들어 저장한다 → Cup */
export function startCup(save, opts) {
  const cup = createCup(opts);
  saveCup(save, cup);
  return cup;
}

// ── 읽기 ───────────────────────────────────────────────────────────────────────

/** 그 경기 → Fixture | null */
export function getFixture(cup, fixtureId) {
  for (const r of cup.rounds) for (const f of r.fixtures) if (f.id === fixtureId) return f;
  return null;
}

/** 지금 라운드 → { index, name, pitch, difficulty, fixtures } | null (컵이 끝났으면 null) */
export function currentRound(cup) {
  const r = cup.rounds[cup.round];
  return r ? { ...r, name: roundName(r.index) } : null;
}

/** 사람의 팀이 아직 하지 않은 이번 라운드 경기 → Fixture | null */
export function humanFixture(cup) {
  const r = cup.rounds[cup.round];
  if (!r) return null;
  return r.fixtures.find((f) => !f.result && (f.a === cup.human || f.b === cup.human)) || null;
}

/** 이번 라운드에서 시뮬레이션으로 낼 경기(사람의 팀이 없는 것) 가운데 결과가 없는 것 → Fixture[] */
export function pendingFixtures(cup) {
  const r = cup.rounds[cup.round];
  if (!r) return [];
  return r.fixtures.filter((f) => !f.result && f.a && f.b && f.a !== cup.human && f.b !== cup.human);
}

/** 사람의 팀이 아직 살아 있는가 (진 경기가 없는가) */
export function humanAlive(cup) {
  for (const r of cup.rounds) {
    for (const f of r.fixtures) if (f.result && (f.a === cup.human || f.b === cup.human) && f.result.winner !== cup.human) return false;
  }
  return true;
}

/**
 * 다음에 할 일 → { type: 'human', fixture } | { type: 'sim', fixture } | { type: 'done', champion, won }.
 * 사람의 경기가 먼저이고, 그다음 이번 라운드의 다른 경기들. 모든 경기에 결과가 나면 recordResult 가 다음 라운드로 넘긴다.
 */
export function nextStep(cup) {
  if (cup.champion) return { type: 'done', champion: cup.champion, won: cup.champion === cup.human };
  const h = humanFixture(cup);
  if (h) return { type: 'human', fixture: h };
  const p = pendingFixtures(cup);
  if (p.length) return { type: 'sim', fixture: p[0] };
  return { type: 'done', champion: cup.champion, won: false };
}

/** 'human' | 'sim' | 'won' | 'lost' — 화면의 큰 글자 고르기. lost 는 탈락했지만 남은 경기가 있을 수 있다(nextStep 으로 이어 돌린다) */
export function cupStatus(cup) {
  if (cup.champion) return cup.champion === cup.human ? 'won' : 'lost';
  if (!humanAlive(cup)) return 'lost';
  return humanFixture(cup) ? 'human' : 'sim';
}

function sideView(cup, id) {
  if (!id) return null;
  const T = getTeam(id);
  return { id, name: T.name, short: T.id.toUpperCase(), colors: T.colors, human: id === cup.human };
}

/**
 * 대진표 그리기용 → [{ index, name, pitch, difficulty, current, fixtures: [{ id, a, b, score, winner, played, human }] }]
 * a · b = { id, name, short, colors, human } | null (아직 정해지지 않은 자리)
 */
export function bracketView(cup) {
  return cup.rounds.map((r) => ({
    index: r.index,
    name: roundName(r.index),
    pitch: r.pitch,
    difficulty: r.difficulty,
    current: r.index === cup.round,
    fixtures: r.fixtures.map((f) => ({
      id: f.id,
      a: sideView(cup, f.a),
      b: sideView(cup, f.b),
      score: f.result ? f.result.score.slice() : null,
      winner: f.result ? f.result.winner : null,
      golden: f.result ? f.result.golden : false,
      judged: f.result ? f.result.judged : false,
      played: !!f.result,
      human: f.a === cup.human || f.b === cup.human,
    })),
  }));
}

// ── 경기 설정 ──────────────────────────────────────────────────────────────────

/**
 * 그 경기의 createMatch 설정 (8.1절).
 * 사람의 경기: 사람의 팀이 홈(팀 0), opts = { device: 'kb', cutin, autoSwitch, intro: true }. 고른 전·후반 길이.
 * 다른 경기: AI 대 AI, 전·후반 BALANCE.modes.cup.simHalfSeconds (createRunner 가 headless 로 고친다).
 * 사람의 경기도 opts.cpu = true 면 AI 대 AI 설정(자동 진행 · 시험용)을 준다.
 */
export function fixtureConfig(cup, fixtureId, opts = {}) {
  const f = getFixture(cup, fixtureId);
  if (!f || !f.a || !f.b) throw new Error('cup: fixture not ready ' + fixtureId);
  const r = cup.rounds[f.round];
  const hasHuman = f.a === cup.human || f.b === cup.human;
  const play = hasHuman && !opts.cpu;
  const home = hasHuman && f.b === cup.human ? f.b : f.a;
  const away = home === f.a ? f.b : f.a;
  const options = { hazards: cup.hazards, golden: true, intro: play ? opts.intro !== false : false };
  if (play && opts.cutin) options.cutin = opts.cutin;
  if (play && opts.autoSwitch) options.autoSwitch = opts.autoSwitch === 'on' ? 'always' : opts.autoSwitch;
  return {
    home, away,
    pitch: r.pitch,
    halfSeconds: play ? cup.halfSeconds : (opts.cpu && hasHuman ? cup.halfSeconds : CUP.simHalfSeconds),
    difficulty: [r.difficulty, r.difficulty],
    seed: f.seed,
    humans: play ? [{ team: 0, device: opts.device || 'kb' }] : [],
    mode: 'cup',
    options,
  };
}

/**
 * 사람의 이번 경기를 여는 Intent (12.6절) → { type: 'match', config, context: { mode: 'cup', cup: { seed, fixture, round }, lesson: null } } | null.
 * 경기가 끝나면 ui.after(summary, intent) 에서 recordHumanResult(save, intent.context.cup, summary) 를 부른다.
 */
export function cupIntent(cup, opts = {}) {
  const f = humanFixture(cup);
  if (!f) return null;
  return {
    type: 'match',
    config: fixtureConfig(cup, f.id, opts),
    context: { mode: 'cup', cup: { seed: cup.seed, fixture: f.id, round: f.round }, lesson: null },
  };
}

// ── 결과 ───────────────────────────────────────────────────────────────────────

function cloneCup(cup) {
  return JSON.parse(JSON.stringify(cup));
}

/** 결과를 넣을 수 있는 경기인가 */
function openFixture(cup, f) {
  return !!f && !f.result && !!f.a && !!f.b && f.round === cup.round && !cup.champion;
}

/**
 * 경기 결과를 넣은 새 컵 (주어진 cup 은 고치지 않는다). summary 는 sim.summarize 의 Summary (8.7절).
 * 라운드의 모든 경기가 끝나면 이긴 팀을 다음 라운드의 자리에 올리고 round 를 하나 올린다. 결승이 끝나면 champion.
 * 이미 결과가 있거나 이번 라운드가 아닌 경기면 그대로 돌려준다(두 번 불러도 안전).
 */
export function recordResult(cup, fixtureId, summary) {
  const f0 = getFixture(cup, fixtureId);
  if (!openFixture(cup, f0)) return cup;
  const ids = [summary.home.id, summary.away.id];
  if (!ids.includes(f0.a) || !ids.includes(f0.b)) throw new Error('cup: summary teams do not match ' + fixtureId);
  const next = cloneCup(cup);
  const f = getFixture(next, fixtureId);
  const goalsOf = (id) => summary.score[ids.indexOf(id)];
  let winner = summary.winner === 0 ? summary.home.id : summary.winner === 1 ? summary.away.id : null;
  if (!winner) {
    // 단판 승부라 비길 수 없다(골든골 · 판정). 그래도 비긴 요약이 오면 경기 시드로 가른다 — 같은 컵이면 같은 결과
    winner = randInt(makeRng(f.seed, 'cup.tiebreak'), 0, 1) === 0 ? f.a : f.b;
  }
  const mvpRec = Number.isInteger(summary.mvp) && summary.players ? summary.players.find((p) => p.id === summary.mvp) : null;
  f.result = {
    score: [goalsOf(f.a), goalsOf(f.b)],
    winner,
    golden: !!summary.golden,
    judged: !!summary.judged,
    mvp: mvpRec ? mvpRec.heroId : null,
  };
  const round = next.rounds[next.round];
  if (round.fixtures.every((x) => x.result)) {
    const up = next.rounds[next.round + 1];
    if (up) {
      round.fixtures.forEach((x, i) => {
        const g = up.fixtures[Math.floor(i / 2)];
        if (i % 2 === 0) g.a = x.result.winner; else g.b = x.result.winner;
      });
    } else {
      next.champion = round.fixtures[0].result.winner;
    }
    next.round += 1;
  }
  return next;
}

/**
 * 사람의 경기가 끝난 뒤: 저장된 컵을 읽어 결과를 넣고 저장한다 → Cup | null.
 * ref = intent.context.cup ({ seed, fixture }). 저장된 컵이 다른 컵이거나(그사이 새 컵) 이미 넣은 결과면 저장된 컵을 그대로 돌려준다.
 * summary 가 null(일시정지에서 나가기)이면 결과 없이 돌려준다 — 그 경기는 다시 할 수 있다.
 */
export function recordHumanResult(save, ref, summary) {
  const cup = loadCup(save);
  if (!cup || !ref || ref.seed !== cup.seed || !summary) return cup;
  const next = recordResult(cup, ref.fixture, summary);
  if (next !== cup) saveCup(save, next);
  return next;
}

// ── 다른 경기 돌리기 (sim 주입) ─────────────────────────────────────────────────

/**
 * 그 경기를 화면 없이 조금씩 돌리는 러너 (12.6절: 프레임마다 run 한 번).
 * → { fixtureId, run(budgetMs = 8, clock) → 끝났으면 true, progress() → 0…1, summary() → Summary }
 * clock 은 ms 시계 함수(브라우저는 performance.now) — sim 의 Runner.run 셋째 인자 (core.js 의 계약과 다름 참조).
 */
export function createFixtureRunner(cup, fixtureId, sim) {
  const config = fixtureConfig(cup, fixtureId, { cpu: true });
  const runner = sim.createRunner(config);
  const expect = Math.max(1, config.halfSeconds * 60 * 2);
  return {
    fixtureId,
    get match() { return runner.match; },
    run(budgetMs = 8, clock = null) {
      return runner.run(budgetMs, CUP.simTicksPerFrame, clock);
    },
    progress() {
      const m = runner.match;
      if (m.phase === 'ended') return 1;
      const played = m.period >= 3 ? expect : (m.period - 1) * (expect / 2) + Math.min(m.clock.ticks, m.clock.limit);
      return Math.max(0, Math.min(0.99, played / expect));
    },
    summary() { return runner.summary(); },
  };
}

/** 그 경기를 끝까지 한 번에 돌린다 → Summary (시험 · 빨리 감기용. 화면에서는 createFixtureRunner 로 나눠 돌린다) */
export function simulateFixture(cup, fixtureId, sim) {
  const config = fixtureConfig(cup, fixtureId, { cpu: true });
  const runner = sim.createRunner(config);
  let guard = 0;
  while (!runner.run(1000, MAX_SIM_TICKS) && guard++ < 1000) { /* run 이 틱 수로 끊는다 */ }
  if (runner.match.phase !== 'ended') throw new Error('cup: fixture did not end ' + fixtureId);
  return runner.summary();
}

/**
 * 이번 라운드의 다른 경기를 모두 돌려 결과를 넣는다. save 를 주면 경기 하나가 끝날 때마다 저장한다 → Cup.
 * 사람의 경기가 남아 있어도 다른 경기는 돌린다(순서는 화면의 몫).
 */
export function simulatePending(cup, sim, save = null) {
  let c = cup;
  for (const f of pendingFixtures(c)) {
    c = recordResult(c, f.id, simulateFixture(c, f.id, sim));
    if (save) saveCup(save, c);
  }
  return c;
}

// ── 저장 (herokick.cup · herokick.records) ─────────────────────────────────────

/** 저장 → bool */
export function saveCup(save, cup) {
  return save ? save.set(SAVE_KEY, cup) : false;
}

function validCup(c) {
  if (!c || c.kind !== 'cup' || c.v !== 1 || !Number.isInteger(c.seed) || !Array.isArray(c.teams) || !Array.isArray(c.rounds)) return false;
  const ids = teamIds();
  if (c.teams.length !== ids.length || new Set(c.teams).size !== ids.length || !c.teams.every((id) => ids.includes(id))) return false;
  if (!ids.includes(c.human) || !DIFFICULTIES.includes(c.difficulty)) return false;
  if (c.rounds.length !== CUP.rounds.length || !Number.isInteger(c.round) || c.round < 0 || c.round > c.rounds.length) return false;
  for (const r of c.rounds) {
    if (!Array.isArray(r.fixtures) || !DIFFICULTIES.includes(r.difficulty)) return false;
    try { getPitch(r.pitch); } catch { return false; }
    for (const f of r.fixtures) {
      if (typeof f.id !== 'string' || !Number.isInteger(f.seed)) return false;
      for (const s of [f.a, f.b]) if (s !== null && !ids.includes(s)) return false;
      if (f.result && (!Array.isArray(f.result.score) || ![f.a, f.b].includes(f.result.winner))) return false;
    }
  }
  if (c.champion !== null && !ids.includes(c.champion)) return false;
  return true;
}

/** 저장된 컵 → Cup | null (없거나 모양이 틀리면 null — 데이터가 바뀌어 팀이 달라진 옛 저장도 버린다) */
export function loadCup(save) {
  if (!save) return null;
  const c = save.get(SAVE_KEY, null);
  if (!validCup(c)) return null;
  const { v, kind, seed, human, difficulty, halfSeconds, hazards, teams, rounds, round, champion, recorded } = c;
  return JSON.parse(JSON.stringify({ v, kind, seed, human, difficulty, halfSeconds, hazards, teams, rounds, round, champion, recorded: !!recorded }));
}

/** 이어 할 컵이 있는가 (타이틀 · 메뉴의 "이어 하기") */
export function hasCup(save) {
  return loadCup(save) !== null;
}

/** 컵을 그만둔다 (저장을 지운다) → bool */
export function abandonCup(save) {
  return save ? save.remove(SAVE_KEY) : false;
}

/** 팀별 기록 → { [teamId]: { w, l, cups } } (herokick.records 의 teams) */
export function loadRecords(save) {
  const r = save ? save.get(RECORDS_KEY, null) : null;
  return r && r.teams && typeof r.teams === 'object' ? r.teams : {};
}

/**
 * 컵을 마친다: 사람의 팀이 우승했으면 그 팀의 우승 수를 하나 올리고(한 번만), 저장된 컵을 지운다 → { champion, won }.
 * 기록 모양: herokick.records = { v: 1, teams: { [teamId]: { w, l, cups } } } — 이 파일은 cups 만 고친다.
 * 승 · 패는 결과 화면이 모든 모드에 대해 같은 모양으로 올린다(겹쳐 세지 않게 여기서는 세지 않는다).
 */
export function finishCup(save, cup) {
  const won = !!cup.champion && cup.champion === cup.human;
  if (won && !cup.recorded && save) {
    save.update(RECORDS_KEY, (old) => {
      const teams = old && old.teams && typeof old.teams === 'object' ? { ...old.teams } : {};
      const cur = teams[cup.human] && typeof teams[cup.human] === 'object' ? teams[cup.human] : {};
      teams[cup.human] = { w: cur.w | 0, l: cur.l | 0, cups: (cur.cups | 0) + 1 };
      return { v: 1, teams };
    });
  }
  abandonCup(save);
  return { champion: cup.champion, won };
}

// ── 보기용 가짜 컵 (uilab · 스크린샷) ───────────────────────────────────────────

/**
 * 시뮬레이션 없이 결과를 지어 채운 컵 (uilab 의 대진표 화면 · 스크린샷용). played = 결과를 채울 경기 수 (0…7).
 * 점수는 시드 난수로 짓는다 — 실제 경기 결과가 아니다.
 */
export function sampleCup(seed = 7, played = 5, human = 'kor') {
  let cup = createCup({ human: isTeam(human) ? human : teamIds()[0], seed });
  const rng = makeRng(seed, 'cup.sample');
  for (let n = 0; n < played && !cup.champion; n++) {
    const f = cup.rounds[cup.round].fixtures.find((x) => !x.result);
    let sa = randInt(rng, 0, 4);
    let sb = randInt(rng, 0, 4);
    if (sa === sb) { if (rand(rng) < 0.5) sa += 1; else sb += 1; }
    const summary = {
      home: { id: f.a }, away: { id: f.b }, score: [sa, sb], winner: sa > sb ? 0 : 1, golden: false, judged: false, mvp: -1, players: [],
    };
    cup = recordResult(cup, f.id, summary);
  }
  return cup;
}

/** 경기 결과 한 줄의 최우수 선수 이름 (없으면 '') — 대진표의 작은 글자 */
export function mvpName(fixture) {
  const id = fixture && fixture.result && fixture.result.mvp;
  if (!id) return '';
  try { return getHero(id).name; } catch { return ''; }
}
