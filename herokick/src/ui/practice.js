// src/ui/practice.js — 연습과 수련 과제 10개 (GDD 16.1, ARCHITECTURE 8.1 · 8.7 · 11.4 · 12.6절). 담당 ui (모드 로직).
//
// 화면이 없는 순수 로직이다. 경기 장면은 수련 경기(drillIntent)를 열고, 매 sim.step 바로 뒤에 drillTick(run, match, sim) 을 부른다.
// drillTick 은 match 의 상태와 그 틱의 match.events 만 읽어 과제의 셈을 올리고, 과제 장면(선수 자리 · 공)을 놓을 때는
// 계약의 sim.debugScenario(8.7절) 만 쓴다. run 이 'passed' 나 'failed' 가 되면 장면이 경기를 닫고 recordDrill 로 저장한다.
//
//   Drill { id, n, dummy, difficulty, infiniteKi, limitSec, goals: [{ id, need, unit }] }   글자는 text.js 의 practice.* 열쇠
//   DrillRun (평범한 객체 — 화면이 그대로 그린다)
//     { v: 1, drill, status: 'running'|'passed'|'failed', ticks, limit, goals: [{ id, need, n }],
//       stage: 'serve'|'live'|'reset', wait, since, served, last, mem }
//
// 시간은 경기가 도는 모든 틱(골 · 킥오프 · 컷인 · 격돌 포함)을 센다 — 제한 시간 150초는 실제로 150초 뒤에 끝난다.
// (예전에는 'play' 이면서 연출 밖인 틱만 세어, 골이 자주 나는 격돌 과제가 150초 제한에 500초 넘게 걸렸다.)
// 연습 경기는 시계가 없으므로(practice.noClock) 과제의 시간은 여기서 잰다.
// 셈은 사람이 조종한 선수의 행동만 친다: 그 틱의 입력을 받은 선수(직전 틱의 team.ctrl)와 지금의 team.ctrl.
// 패스 · 슛처럼 뒤늦게 끝나는 것은 찬 순간 사람이 찼는지를 기억해 둔다.
//
// 시뮬레이션은 들여오지 않는다(타이틀까지 받는 양 — 17.4절). sim 은 src/sim/index.js 의 이름공간을 인자로 받는다.
// 계약과 다름: 2.2절은 practice.js 가 src/sim/index.js 를 들여와도 된다고 하지만, 화면이 이 파일을 정적으로 들여오면
// 시뮬레이션 전체가 타이틀 예산에 세어진다. 그래서 tournament.js 처럼 주입받는다.

import { BALANCE, getTeam, getHero, heroSpecials, listTeams, resolveTeam } from '../data/index.js';
import { cleanSetting } from '../core/save.js';
import { fromLine, lineX, midX, wideZ } from '../data/fieldmap.js';

const PR = BALANCE.modes.practice;
/** 공 되돌리기 · 과제 장면을 다시 놓기까지의 틱 (GDD 16.1 "공 되돌리기(30틱)") */
export const RESET_TICKS = PR.resetBallTicks;
const TPS = 60;
const PI2 = Math.PI / 2;
const NONE = -1;

// 선수 자리 (월드 좌표, 사람 팀이 +X 로 공격한다). 과제에 끼지 않는 선수를 비켜 세우는 곳
// 44 × 28 기준 자리를 지금 경기장 크기로 옮긴다 (FOOTBALL2 1.3: 골 가까이는 선 기준, 중원은 비례, 측면은 폭 비례)
const PARK0 = [[midX(-14), wideZ(12)], [lineX(-18), wideZ(7)], [midX(-14), wideZ(-12)], [lineX(-18), wideZ(-7)]];
const PARK1 = [[lineX(17), wideZ(13)], [lineX(20), wideZ(8)], [lineX(17), wideZ(-13)], [lineX(20), wideZ(-8)]];
const GK0 = [lineX(-20.5), 0];
const GK1 = [lineX(20.5), 0];

// ── 과제 데이터 ─────────────────────────────────────────────────────────────────

function drill(id, n, o) {
  return Object.freeze({
    id, n,
    dummy: o.dummy || 'still',
    difficulty: o.difficulty || 'normal',
    infiniteKi: o.infiniteKi !== false,
    limitSec: o.limitSec,
    goals: Object.freeze(o.goals.map(([gid, need, unit]) => Object.freeze({ id: gid, need, unit: unit || '' }))),
  });
}

/**
 * 수련 과제 10개 (GDD 16.1 의 차례). dummy · difficulty 는 상대(팀 1) 허수아비, infiniteKi 는 기력 무한.
 * goals 의 need 를 모두 채우면 통과, limitSec 초(진행 시간)가 지나면 실패. unit 'm' 는 거리(미터).
 * 이름 · 설명 · 목표 글자: text.js 의 'practice.drill.<id>' · 'practice.drill.<id>.desc' · 'practice.goal.<id>.<goal>'.
 */
export const DRILLS = Object.freeze([
  drill('move', 1, { limitSec: 60, goals: [['run', 40, 'm'], ['sprint', 15, 'm'], ['cutback', 2]] }),
  drill('pass', 2, { limitSec: 90, goals: [['short', 3], ['long', 2]] }),
  drill('shot', 3, { limitSec: 90, goals: [['charged', 2], ['perfect', 1], ['goal', 1]] }),
  drill('curve', 4, { limitSec: 90, goals: [['curve', 2], ['curveGoal', 1]] }),
  drill('aerial', 5, { limitSec: 120, goals: [['volley', 1], ['header', 1]] }),
  drill('combo', 6, { limitSec: 90, goals: [['combo', 2]] }),
  drill('tackle', 7, { limitSec: 90, goals: [['tackle', 2], ['barge', 1]] }),
  drill('dodge', 8, { limitSec: 180, dummy: 'defend', difficulty: 'legend', infiniteKi: false, goals: [['dodge', 2], ['perfect', 1], ['counter', 1]] }),
  drill('special', 9, { limitSec: 120, goals: [['spShot', 1], ['spDribble', 1], ['spDefense', 1]] }),
  drill('clash', 10, { limitSec: 150, goals: [['save', 2], ['perfect', 1]] }),
]);

/** id → Drill (없으면 던진다) */
export function getDrill(id) {
  const d = DRILLS.find((x) => x.id === id);
  if (!d) throw new Error('practice: unknown drill ' + id);
  return d;
}

/** 과제의 text.js 열쇠 → { name, desc, goals: { [goalId]: key } } */
export function drillKeys(id) {
  const d = getDrill(id);
  const goals = {};
  for (const g of d.goals) goals[g.id] = 'practice.goal.' + d.id + '.' + g.id;
  return { name: 'practice.drill.' + d.id, desc: 'practice.drill.' + d.id + '.desc', goals };
}

// ── 경기 설정 ──────────────────────────────────────────────────────────────────

function teamSide(home) {
  if (home && typeof home === 'object') return { id: home.id, lineup: home.lineup.slice(), side: home };
  const id = typeof home === 'string' ? home : 'kor';
  const T = getTeam(id);
  return { id: T.id, lineup: T.lineup.slice(), side: T.id };
}

function defaultAway(homeId) {
  const ids = listTeams().map((x) => x.id);
  const i = ids.indexOf(homeId);
  return ids[(i + 1 + ids.length) % ids.length] === homeId ? ids[0] : ids[(i + 1 + ids.length) % ids.length];
}

/**
 * 수련 과제 경기의 createMatch 설정 (8.1절). opts = { home: teamId|Dream(toTeam), away, pitch: 'grass', device: 'kb', seed, cutin, ball }.
 * ball = 경기 공 id (FOOTBALL2 6.3 — 없거나 모르는 id 면 sim 이 기본 공으로. 시범은 넘기지 않는다).
 * 자동 전환은 'assist'(공을 가진 동료로만) 로 고정한다 — 과제 중에 조종 선수가 멋대로 바뀌지 않게.
 */
export function drillConfig(drillId, opts = {}) {
  const d = getDrill(drillId);
  const home = teamSide(opts.home);
  const options = { hazards: false, intro: false, autoSwitch: 'assist', golden: false };
  const cutin = cleanSetting('cutin', opts.cutin);       // 설정의 틀린 글자가 createMatch 를 막지 않게
  if (cutin) options.cutin = cutin;
  return {
    home: home.side,
    away: opts.away || defaultAway(home.id),
    pitch: opts.pitch || 'grass',
    difficulty: ['normal', d.difficulty],
    seed: Number.isInteger(opts.seed) ? opts.seed >>> 0 : d.n,
    humans: [{ team: 0, device: opts.device || 'kb' }],
    mode: 'practice',
    options,
    practice: { infiniteKi: d.infiniteKi, dummy: d.dummy, noClock: true },
    ...(typeof opts.ball === 'string' ? { ball: opts.ball } : {}),
  };
}

/** 수련 과제를 여는 Intent (12.6절) → { type: 'match', config, context: { mode: 'practice', cup: null, lesson: drillId } } */
export function drillIntent(drillId, opts = {}) {
  return { type: 'match', config: drillConfig(drillId, opts), context: { mode: 'practice', cup: null, lesson: drillId } };
}

/**
 * 자유 연습의 설정. opts = { home, away, pitch, device, seed, dummy: 'still'|'defend'|'attack', infiniteKi, autoSwitch, cutin, hazards, ball }.
 * 시계 없음 · 기력 무한(끌 수 있다) · 허수아비 셋 중 하나 (GDD 16.1).
 */
export function practiceConfig(opts = {}) {
  const home = teamSide(opts.home);
  const dummy = ['still', 'defend', 'attack'].includes(opts.dummy) ? opts.dummy : 'still';
  const options = { hazards: opts.hazards === true, intro: false, golden: false };
  const cutin = cleanSetting('cutin', opts.cutin);
  const autoSwitch = cleanSetting('autoSwitch', opts.autoSwitch);
  if (cutin) options.cutin = cutin;
  if (autoSwitch) options.autoSwitch = autoSwitch;
  return {
    home: home.side,
    away: opts.away || defaultAway(home.id),
    pitch: opts.pitch || 'grass',
    difficulty: ['normal', opts.difficulty || 'normal'],
    seed: Number.isInteger(opts.seed) ? opts.seed >>> 0 : 1,
    humans: [{ team: 0, device: opts.device || 'kb' }],
    mode: 'practice',
    options,
    practice: { infiniteKi: opts.infiniteKi === undefined ? PR.infiniteKiDefault : !!opts.infiniteKi, dummy, noClock: true },
    ...(typeof opts.ball === 'string' ? { ball: opts.ball } : {}),
  };
}

/** 자유 연습의 Intent → context.lesson = null */
export function practiceIntent(opts = {}) {
  return { type: 'match', config: practiceConfig(opts), context: { mode: 'practice', cup: null, lesson: null } };
}

/**
 * 영웅의 필살기 목록 (연습 화면의 "내 영웅의 필살기") → [{ kind, id, name, cost, quote }]. 궁극기는 그 팀의 주장일 때만 쓴다.
 */
export function heroMoves(heroId) {
  const sp = heroSpecials(heroId);
  const out = [];
  for (const kind of ['shot', 'dribble', 'defense', 'save', 'ultimate']) {
    const s = sp[kind];
    if (s) out.push({ kind, id: s.id, name: s.name, cost: s.cost, quote: s.quote });
  }
  return out;
}

// ── 진행 ───────────────────────────────────────────────────────────────────────

/** 팀에 필살 돌파를 가진 필드 영웅이 있는가 (드림팀은 없을 수도 있다) */
function teamHasKind(home, kind) {
  const { lineup } = teamSide(home);
  return lineup.slice(1).some((h) => !!heroSpecials(h)[kind]);
}

/**
 * 새 진행 상태. opts = { home } — 수련할 팀(drillConfig 와 같은 것). 팀에 없는 기술의 목표는 need 0 으로 둔다
 * (필살 돌파를 가진 영웅이 없는 드림팀의 ⑨ 과제).
 */
export function createDrillRun(drillId, opts = {}) {
  const d = getDrill(drillId);
  const goals = d.goals.map((g) => ({ id: g.id, need: g.need, n: 0 }));
  if (d.id === 'special' && !teamHasKind(opts.home, 'dribble')) goals.find((g) => g.id === 'spDribble').need = 0;
  return {
    v: 1, drill: d.id, status: 'running',
    ticks: 0, limit: d.limitSec * TPS,
    goals,
    stage: 'serve', wait: 0, since: 0, served: 0, last: NONE,
    mem: { actor: NONE, pass: null, shot: null, free: 0, lost: 0, dctrl: NONE, x: 0, z: 0, cross: '', victim: NONE, carrier: NONE, shooter: 0, servedAt: 0 },
  };
}

/** 진행을 화면용으로 → { status, secondsLeft, timeRatio, done, total, goals: [{ id, need, n, shown, done, unit, key }] } */
export function drillProgress(run) {
  const d = getDrill(run.drill);
  const keys = drillKeys(d.id);
  const goals = run.goals.map((g) => {
    const unit = d.goals.find((x) => x.id === g.id).unit;
    return { id: g.id, need: g.need, n: g.n, shown: Math.min(g.need, Math.floor(g.n)), done: g.n >= g.need, unit, key: keys.goals[g.id] };
  });
  return {
    status: run.status,
    secondsLeft: Math.max(0, Math.ceil((run.limit - run.ticks) / TPS)),
    timeRatio: Math.min(1, run.ticks / run.limit),
    done: goals.filter((g) => g.done).length,
    total: goals.length,
    goals,
  };
}

function goal(run, id) {
  return run.goals.find((g) => g.id === id);
}

function bump(run, id, by = 1) {
  const g = goal(run, id);
  if (g) g.n += by;
}

function unmet(run, id) {
  const g = goal(run, id);
  return !!g && g.n < g.need;
}

/** 아직 남은 목표 중 첫째 id (없으면 null) */
function nextGoal(run) {
  const g = run.goals.find((x) => x.n < x.need);
  return g ? g.id : null;
}

// ── 경기 상태 읽기 ─────────────────────────────────────────────────────────────

const pl = (m, id) => m.players[id];
const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const ballSpeed = (b) => Math.hypot(b.vx, b.vz);

function ready(m) {
  return m.phase === 'play' && !m.cine && !m.clash && !m.prompt && m.ball.mode !== 'special';
}

function ownerTeam(m) {
  const b = m.ball;
  if ((b.mode === 'owned' || b.mode === 'held') && b.owner >= 0) return pl(m, b.owner).team;
  return NONE;
}

/** 공을 다루는 시도가 끝났는가: 골 · 골키퍼가 잡음 · 상대가 가짐 · 멈춘 공 */
function attemptOver(m, run) {
  if (m.phase !== 'play') return true;
  const b = m.ball;
  if (b.mode === 'held') return true;
  if (ownerTeam(m) === 1) return true;
  return b.mode === 'free' && run.mem.free > 45;
}

/** 팀 0 의 조종 선수가 아닌 필드 선수들 (id 차례) */
function mates(m, actor) {
  return [1, 2, 3, 4].filter((id) => id !== actor);
}

/** 쓰러지지 않은 팀 1 필드 선수 가운데 차례(run.mem.victim)로 다음 사람 */
function nextOpponent(m, run, prefer = [9, 8, 7, 6]) {
  const free = prefer.filter((id) => { const s = pl(m, id).state; return s === 'idle' || s === 'move'; });
  if (!free.length) return NONE;
  const k = free.indexOf(run.mem.victim);
  return free[(k + 1) % free.length];
}

// ── 장면 만들기 (debugScenario 에 줄 것들) ───────────────────────────────────────

const place = (id, x, z, yaw) => ({ type: 'place', player: id, x, z, yaw });
const give = (id) => ({ type: 'give', player: id });

/** 과제에 끼지 않는 선수를 비켜 세운다. keep = 그대로 둘 id 들 */
function parkAll(m, keep) {
  const out = [];
  if (!keep.includes(0)) out.push(place(0, GK0[0], GK0[1], PI2));
  if (!keep.includes(5)) out.push(place(5, GK1[0], GK1[1], -PI2));
  let i = 0;
  for (const id of [1, 2, 3, 4]) { if (!keep.includes(id)) { const s = PARK0[i % PARK0.length]; out.push(place(id, s[0], s[1], PI2)); } i++; }
  i = 0;
  for (const id of [6, 7, 8, 9]) { if (!keep.includes(id)) { const s = PARK1[i % PARK1.length]; out.push(place(id, s[0], s[1], -PI2)); } i++; }
  return out;
}

/**
 * 격투 과제(⑥ ⑦ ⑧)에서 우리 팀 AI 동료가 상대의 공을 빼앗으면 조종이 그 동료로 넘어가 과제가 흐트러진다.
 * 공 가까이(9 m) 다가온 동료를 제자리로 비켜 세우는 장면 → Scenario[]
 */
function keepAway(m, actor) {
  const out = [];
  let i = 0;
  for (const id of [1, 2, 3, 4]) {
    const p = pl(m, id);
    if (id !== actor && (p.state === 'idle' || p.state === 'move') && dist(p, m.ball.x, m.ball.z) < 9) out.push(place(id, PARK0[i][0], PARK0[i][1], PI2));
    i++;
  }
  return out;
}

/** 팀 0 필드 선수 가운데 그 종류의 필살기를 가진 사람 (조종 선수 먼저) */
function capable(m, actor, kind) {
  const ok = (id) => !!pl(m, id).d.sp[kind];
  if (actor >= 1 && actor <= 4 && ok(actor)) return actor;
  for (const id of [2, 3, 4, 1]) if (ok(id)) return id;
  return NONE;
}

// 과제마다: count(run, m, e, actor) — 사건 하나를 센다 · serve(run, m, actor) → { scenarios, done } · again(run, m) → 다시 놓을 때인가
const RULES = {
  move: {
    count(run, m, e, actor) {
      if (e.type === 'cutback' && e.by === actor) bump(run, 'cutback');
    },
    tick(run, m) {
      const id = m.teams[0].ctrl;
      if (id < 0) return;
      const p = pl(m, id);
      if (run.mem.dctrl === id && m.phase === 'play') {
        const d = Math.hypot(p.x - run.mem.x, p.z - run.mem.z);
        if (d < 1) { bump(run, 'run', d); if (p.sprinting) bump(run, 'sprint', d); }
      }
      run.mem.dctrl = id; run.mem.x = p.x; run.mem.z = p.z;
    },
    serve(run, m, actor) {
      return { scenarios: [...parkAll(m, [actor]), place(actor, midX(-10), 0, PI2), give(actor)], done: true };
    },
    again() { return false; },
  },

  pass: {
    count(run, m, e, actor) {
      if (e.type === 'pass' && e.by === actor) run.mem.pass = { by: e.by, t: m.tick };
      else if (e.type === 'passDone' && run.mem.pass && e.by === run.mem.pass.by) {
        bump(run, e.kind === 'ground' && !e.long ? 'short' : 'long');
        run.mem.pass = { ...run.mem.pass, done: true };
      }
    },
    serve(run, m, actor) {
      const [s, l] = mates(m, actor);
      return {
        scenarios: [
          ...parkAll(m, [actor, s, l]),
          place(actor, -8, 0, PI2), place(s, -1, 4, -PI2), place(l, 7, -8, -PI2),
          give(actor),
        ],
        done: true,
      };
    },
    again(run, m) {
      if (run.mem.pass && run.mem.pass.done) return true;
      if (run.mem.pass && m.tick - run.mem.pass.t > 240) return true;
      return attemptOver(m, run) || run.mem.lost > 60;
    },
  },

  shot: {
    count(run, m, e, actor) {
      if (e.type === 'shot' && e.by === actor) {
        run.mem.shot = { by: e.by, t: m.tick, curved: false };
        if (e.charge >= 0.5) bump(run, 'charged');
        if (e.perfect) bump(run, 'perfect');
      } else if (e.type === 'goal' && e.team === 0 && !e.own && run.mem.shot && e.scorer === run.mem.shot.by) bump(run, 'goal');
    },
    serve(run, m, actor) {
      const z = [0, -3, 3][run.served % 3];
      return { scenarios: [...parkAll(m, [actor]), place(actor, midX(8), z, PI2), give(actor)], done: true };
    },
    again(run, m) {
      const shot = run.mem.shot && run.mem.shot.t >= run.mem.servedAt;
      // 찬 뒤: 골 · 골키퍼가 잡음 · 멈춘 공 · 튄 공을 누가 가짐 · 5초
      if (shot) return attemptOver(m, run) || ownerTeam(m) === 0 || m.tick - run.mem.shot.t > 300;
      return attemptOver(m, run) || run.mem.lost > 60;
    },
  },

  curve: {
    count(run, m, e, actor) {
      if (e.type === 'shot' && e.by === actor) run.mem.shot = { by: e.by, t: m.tick, curved: false };
      else if (e.type === 'curve' && run.mem.shot && e.by === run.mem.shot.by && !run.mem.shot.curved) {
        run.mem.shot = { ...run.mem.shot, curved: true };
        bump(run, 'curve');
      } else if (e.type === 'goal' && e.team === 0 && !e.own && run.mem.shot && run.mem.shot.curved && e.scorer === run.mem.shot.by) bump(run, 'curveGoal');
    },
    serve(run, m, actor) {
      const z = run.served % 2 === 0 ? -5 : 5;
      return { scenarios: [...parkAll(m, [actor]), place(actor, midX(9), z, PI2), give(actor)], done: true };
    },
    again(run, m) { return RULES.shot.again(run, m); },
  },

  aerial: {
    count(run, m, e, actor) {
      if (e.type === 'shot' && e.by === actor) {
        run.mem.shot = { by: e.by, t: m.tick };
        if (e.kind === 'volley' || e.kind === 'overhead') bump(run, 'volley');
        else if (e.kind === 'header') bump(run, 'header');
      }
    },
    serve(run, m, actor) {
      // 낮은 크로스는 발리, 높은 크로스는 헤딩 (GDD 6.6: 1.2 m 아래는 발리). 남은 목표에 맞춰 띄운다
      const high = !unmet(run, 'volley') && unmet(run, 'header') ? true : unmet(run, 'volley') ? false : run.served % 2 === 1;
      run.mem.cross = high ? 'high' : 'low';
      const ball = high ? { type: 'ball', x: midX(11.4), y: 0.8, z: wideZ(-9), vx: 0, vy: 9, vz: 11 } : { type: 'ball', x: midX(11.4), y: 0.8, z: wideZ(-9), vx: 0, vy: 7, vz: 10 };
      return { scenarios: [...parkAll(m, [actor]), place(actor, midX(11), 0, PI2), ball], done: true };
    },
    again(run, m) {
      const shot = run.mem.shot && run.mem.shot.t >= run.mem.servedAt;
      if (shot) return attemptOver(m, run);
      return run.since > 150;
    },
  },

  combo: {
    keepAway: true,
    count(run, m, e, actor) {
      if (e.type === 'combo' && e.by === actor && e.count === 3) { bump(run, 'combo'); run.mem.done = true; }
    },
    serve(run, m, actor) {
      const v = nextOpponent(m, run, [7, 8, 9, 6]);
      if (v === NONE) return null;
      run.mem.victim = v;
      run.mem.done = false;
      return { scenarios: [...parkAll(m, [actor, v]), place(actor, -2, 0, PI2), place(v, -0.4, 0, -PI2), give(v)], done: true };
    },
    again(run, m) {
      if (run.mem.done) return true;
      const v = pl(m, run.mem.victim);
      if (v.state === 'down') return true;
      return run.since > 600;
    },
  },

  tackle: {
    keepAway: true,
    count(run, m, e, actor) {
      if (e.type === 'tackle' && e.by === actor) {
        if (e.result === 'clean' || e.result === 'ball') bump(run, 'tackle');
        run.mem.done = true;
      } else if (e.type === 'hit' && e.attacker === actor && e.kind === 'barge') { bump(run, 'barge'); run.mem.done = true; }
    },
    serve(run, m, actor) {
      const c = nextOpponent(m, run, [7, 8, 9, 6]);
      if (c === NONE) return null;
      run.mem.victim = c;
      run.mem.done = false;
      const gap = unmet(run, 'tackle') ? 4 : 9;
      return { scenarios: [...parkAll(m, [actor, c]), place(actor, -8, 0, PI2), place(c, -8 + gap, 0, -PI2), give(c)], done: true };
    },
    again(run, m) {
      if (run.mem.done) return true;
      if (m.ball.owner !== run.mem.victim && run.mem.lost === 0 && run.mem.free > 30) return true;
      if (ownerTeam(m) === 0 && run.since > 90) return true;
      return run.since > 600;
    },
  },

  dodge: {
    keepAway: true,
    count(run, m, e, actor) {
      if (e.type === 'dodge' && e.by === actor && (e.kind === 'roll' || e.kind === 'spin')) bump(run, 'dodge');
      else if (e.type === 'perfectDodge' && e.by === actor) bump(run, 'perfect');
      else if (e.type === 'hit' && e.attacker === actor && e.counter) bump(run, 'counter');
    },
    serve(run, m, actor) {
      // 두 단계. (1) 공을 가지고 수비 허수아비 사이로 — 공 가진 선수는 자주 맞으므로 회피(L, 공이 있으면 스핀 무브)와
      // 절묘한 회피를 익힌다. (2) 절묘한 회피를 해냈으면 공 없이 공 가진 상대 곁으로 — 곁의 수비가 덤빌 때 구르기로 피하고
      // 반격(J)한다 (공을 가지면 J 는 패스라 반격이 안 된다).
      const c = nextOpponent(m, run, [7, 8, 9, 6]);
      if (c === NONE) return null;
      run.mem.victim = c;
      run.mem.phase = unmet(run, 'perfect') || unmet(run, 'dodge') ? 'ball' : 'counter';
      if (run.mem.phase === 'ball') {
        const d = [8, 9, 6, 7][[7, 8, 9, 6].indexOf(c)];
        return { scenarios: [place(actor, -6, 0, PI2), give(actor), place(c, -3, 1, -PI2), place(d, -3, -1, -PI2)], done: true };
      }
      // 수비 셋을 바로 곁(앞 양옆 · 뒤)에 세운다 (수비 허수아비는 공 5 m 안에서 1.4 m 안의 공 없는 상대를 먼저 때린다).
      // 곁에 머무는 것은 잠깐이라 again 이 2초마다 다시 세운다
      const [d1, d2, d3] = [7, 8, 9, 6].filter((id) => id !== c);
      return {
        scenarios: [place(actor, -6, 0, PI2), place(c, -3, 0, -PI2), give(c), place(d1, -5.1, 0.9, -PI2), place(d2, -5.1, -0.9, -PI2), place(d3, -7, 0.3, PI2)],
        done: true,
      };
    },
    again(run, m) {
      if (run.mem.phase === 'ball') return run.mem.lost > 120 || run.mem.free > 90 || run.since > 900;
      if (pl(m, m.teams[0].ctrl).counter > 0) return false;   // 반격할 틈은 끊지 않는다
      if (ownerTeam(m) === 0 && run.since > 90) return true;
      return run.since > 120 || run.mem.free > 90;
    },
  },

  special: {
    count(run, m, e, actor) {
      if (e.type === 'special' && e.phase === 'release' && e.team === 0 && (e.by === actor || e.by === m.teams[0].ctrl)) {
        if (e.kind === 'shot') bump(run, 'spShot');
        else if (e.kind === 'dribble') bump(run, 'spDribble');
        else if (e.kind === 'defense') bump(run, 'spDefense');
        run.mem.used = true;
      } else if (e.type === 'special' && e.phase === 'end' && run.mem.used) run.mem.done = true;
    },
    serve(run, m, actor) {
      const want = nextGoal(run);
      if (!want) return null;
      const kind = want === 'spShot' ? 'shot' : want === 'spDribble' ? 'dribble' : 'defense';
      const who = capable(m, actor, kind);
      if (who === NONE) return null;
      if (who !== actor) return { scenarios: [give(who)], done: false };   // 공을 주면 자동 전환이 그 선수로 바꾼다
      run.mem.used = false;
      run.mem.done = false;
      if (kind === 'shot') return { scenarios: [...parkAll(m, [actor]), place(actor, midX(6), 0, PI2), give(actor)], done: true };
      if (kind === 'dribble') return { scenarios: [...parkAll(m, [actor, 7]), place(actor, -6, 0, PI2), place(7, 2, 0, -PI2), give(actor)], done: true };
      const c = 7;
      run.mem.victim = c;
      return { scenarios: [...parkAll(m, [actor, c]), place(c, -3, 0, -PI2), give(c), place(actor, -6, 0, PI2)], done: true };
    },
    again(run, m) {
      if (run.mem.done) return true;
      return run.since > 600;
    },
  },

  clash: {
    count(run, m, e) {
      // 막은 것은 사람이 타이밍 버튼(S)을 눌러 필살 선방으로 맞섰을 때만 친다 (그냥 두어도 골키퍼가 잡는 약한 슛이 있다)
      if (e.type === 'gkPrompt' && e.stage === 'press' && e.team === 0) {
        run.mem.pressed = true;
        if (e.grade === 'perfect') bump(run, 'perfect');
      } else if (e.type === 'clash' && e.stage === 'result' && pl(m, e.gk).team === 0) {
        if (e.result !== 'goal' && run.mem.pressed) bump(run, 'save');
        run.mem.done = true;
      } else if (e.type === 'goal') run.mem.done = true;
    },
    serve(run, m, actor) {
      const gk = pl(m, 0);
      if (gk.state !== 'idle' && gk.state !== 'move') return null;
      if (m.ball.mode === 'held' && ownerTeam(m) === 0) return null;
      const order = [9, 8, 7, 6];
      const shooter = order[run.mem.shooter % order.length];
      run.mem.shooter += 1;
      const sp = pl(m, shooter).d.sp.shot ? heroSpecials(pl(m, shooter).heroId).shot : null;
      if (!sp) return null;
      run.mem.done = false;
      run.mem.pressed = false;
      return { scenarios: [...parkAll(m, [shooter]), { type: 'special', id: sp.id }], done: true };
    },
    again(run, m) {
      if (run.mem.done) return true;
      return run.since > 420;
    },
  },
};

/**
 * 한 틱 진행 — 매 sim.step 바로 뒤에 한 번 부른다(같은 틱을 두 번 불러도 한 번만 센다). → run (같은 객체를 고친다).
 * match.events · 상태만 읽고, 과제 장면은 sim.debugScenario(match, sc) 로만 놓는다. sim = src/sim/index.js 의 이름공간.
 * step 을 여러 번 한 뒤 한 번만 부르면 그사이의 사건은 세지 못한다.
 */
export function drillTick(run, match, sim) {
  if (!run || run.status !== 'running' || !match) return run;
  if (match.tick === run.last) return run;
  run.last = match.tick;
  const m = match;
  const R = RULES[run.drill];
  const T0 = m.teams[0];
  const actor = run.mem.actor >= 0 ? run.mem.actor : T0.ctrl;

  // 1. 그 틱의 사건
  for (const e of m.events) R.count(run, m, e, actor);
  if (R.tick) R.tick(run, m);

  // 2. 공의 형편 (다시 놓을 때를 고르는 데 쓴다)
  const b = m.ball;
  run.mem.free = b.mode === 'free' && ballSpeed(b) < 1.5 ? run.mem.free + 1 : 0;
  run.mem.lost = ownerTeam(m) === 1 ? run.mem.lost + 1 : 0;

  // 3. 시간 · 판정
  const live = m.phase === 'play' && !m.cine && !m.clash;
  if (m.phase !== 'ended') run.ticks += 1;
  if (run.goals.every((g) => g.n >= g.need)) run.status = 'passed';
  else if (run.ticks >= run.limit || m.phase === 'ended') run.status = 'failed';
  if (run.status !== 'running') { run.mem.actor = T0.ctrl; return run; }

  // 4. 과제 장면: serve → live → (again) → reset 30틱 → serve
  if (run.stage === 'live') {
    run.since += 1;
    if (R.keepAway && sim && m.tick % 15 === 0 && m.phase === 'play' && ownerTeam(m) !== 0) {
      for (const sc of keepAway(m, T0.ctrl)) sim.debugScenario(m, sc);
    }
    if (run.since > 3 && R.again(run, m)) { run.stage = 'reset'; run.wait = RESET_TICKS; }
  } else if (run.stage === 'reset') {
    if (live) run.wait -= 1;
    if (run.wait <= 0) run.stage = 'serve';
  }
  if (run.stage === 'serve' && ready(m) && sim && T0.ctrl >= 0) {
    const s = R.serve(run, m, T0.ctrl);
    if (s) {
      for (const sc of s.scenarios) sim.debugScenario(m, sc);
      if (s.done) {
        run.stage = 'live'; run.since = 0; run.served += 1; run.mem.servedAt = m.tick;
        run.mem.free = 0; run.mem.lost = 0; run.mem.pass = null;
      }
    }
  }
  run.mem.actor = T0.ctrl;
  return run;
}

/** 과제를 처음부터 (같은 경기에서 다시) — 셈과 시간을 0 으로, 다음 틱에 장면을 다시 놓는다 → 새 run */
export function restartDrill(run, opts = {}) {
  const next = createDrillRun(run.drill, opts);
  for (const g of next.goals) g.need = run.goals.find((x) => x.id === g.id).need;
  return next;
}

// ── 자유 연습 ──────────────────────────────────────────────────────────────────

/** 공 되돌리기: 조종 선수 발밑으로 공을 주는 장면 → Scenario[] (화면의 단추 · 자동 되돌리기가 sim.debugScenario 로 넣는다) */
export function resetBall(match) {
  const id = match && match.teams[0] ? match.teams[0].ctrl : NONE;
  return id >= 0 ? [give(id)] : [];
}

/** 자유 연습의 상태 → { v: 1, held: 0, last } */
export function createFreeRun() {
  return { v: 1, held: 0, last: NONE };
}

/**
 * 자유 연습 한 틱 (step 뒤). 허수아비가 정지 · 수비일 때 상대가 공을 RESET_TICKS(30틱) 넘게 가지고 있으면 공을 사람에게 돌려준다
 * (GDD 16.1 "공 되돌리기"). 공격 허수아비는 공을 가지고 덤벼야 하므로 돌려주지 않는다. → true 면 이번 틱에 돌려줬다.
 */
export function freeTick(run, match, sim) {
  if (!run || !match || match.tick === run.last) return false;
  run.last = match.tick;
  const pr = match.cfg.practice;
  if (!pr || pr.dummy === 'attack' || match.phase !== 'play' || match.cine || match.clash) { run.held = 0; return false; }
  run.held = ownerTeam(match) === 1 ? run.held + 1 : 0;
  if (run.held < RESET_TICKS) return false;
  run.held = 0;
  for (const sc of resetBall(match)) sim.debugScenario(match, sc);
  return true;
}

// ── 시범 (자동 입력) ───────────────────────────────────────────────────────────

function cmd() {
  return { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false };
}

function steer(c, from, x, z, scale = 1) {
  const dx = x - from.x; const dz = z - from.z; const d = Math.hypot(dx, dz) || 1;
  c.mx = (dx / d) * scale; c.mz = (dz / d) * scale;
  return d;
}

/**
 * 과제의 시범: 상태를 가진 함수 (match, run) → Command (8.2절의 입력 하나)를 돌려준다. match · run 은 읽기만 한다.
 * 화면의 "시범 보기"는 'script' 장치에 이어 준다: input.setScript(() => demo(ctx.match, run)). 시험(modes_proof)도 이것으로 통과를 보인다.
 */
export function createDemo(drillId) {
  getDrill(drillId);
  const st = { t: 0, hold: 0, phase: 0, served: -1, press: -1, pendingC: -1, used: -1, lastOwner: NONE, att: NONE };
  return function demo(m, run) {
    const c = cmd();
    st.t += 1;
    if (!m || !run || m.phase !== 'play') return c;
    const id = m.teams[0].ctrl;
    if (id < 0) return c;
    const me = pl(m, id);
    const b = m.ball;
    const live = run.stage === 'live' && run.since >= 2;
    if (run.served !== st.served) { st.served = run.served; st.hold = 0; st.press = -1; st.used = -1; }
    switch (drillId) {
      case 'move': {
        const leg = Math.floor(st.t / 70) % 2;
        c.mx = leg ? -1 : 1;
        c.sprint = st.t > 140 && !me.exhausted;
        break;
      }
      case 'pass': {
        if (!me.hasBall) {
          // 패스를 받는 쪽: 조종이 받는 선수로 넘어오므로 날아오는 공으로 달려간다 (길게 찬 공은 받는 사람 앞으로 떨어진다)
          st.hold = 0;
          if (live && b.mode === 'free') steer(c, me, b.x + b.vx * 0.25, b.z + b.vz * 0.25);
          break;
        }
        if (!live) { st.hold = 0; break; }
        const long = !unmet(run, 'short') && unmet(run, 'long');
        // 짧게: 가장 가까운 동료, 길게: 가장 먼 동료
        let target = null; let best = long ? -1 : Infinity;
        for (const q of m.players) {
          if (q.team !== 0 || q.isGK || q.id === id) continue;
          const d = dist(q, me.x, me.z);
          if (long ? d > best : d < best) { best = d; target = q; }
        }
        if (!target) break;
        st.hold += 1;
        steer(c, me, target.x, target.z);
        c.a = st.hold > 4 && st.hold <= 4 + (long ? 16 : 3);
        break;
      }
      case 'shot': case 'curve': {
        if (!live) { st.hold = 0; break; }
        if (me.hasBall && st.hold < 42) {
          // 완벽한 슛 구간(40-46틱)에 떼도록 42틱 누른다
          st.hold += 1;
          if (drillId === 'curve') { c.mx = 0.857; c.mz = -0.514; } else steer(c, me, fromLine(0), 0);
          c.b = true;
        } else if (st.hold >= 42 && drillId === 'curve' && st.hold < 42 + 16) {
          st.hold += 1;
          c.mz = -1;   // 감아차기: 찬 뒤 스틱을 옆으로 (휘는 공이 골키퍼를 돌아 들어간다)
        }
        break;
      }
      case 'aerial': {
        if (!live) break;
        const near = Math.hypot(b.x - me.x, b.z - me.z);
        const reach = run.mem.cross === 'high' ? 4.5 : 3.5;
        if (st.press < 0 && b.mode === 'free' && b.y > 0.4 && near < reach) st.press = st.t;
        c.b = st.press >= 0 && st.t - st.press < 2;
        break;
      }
      case 'combo': {
        if (!live) break;
        const v = pl(m, run.mem.victim);
        const d = dist(v, me.x, me.z);
        if (st.press < 0) {
          if (d > 1.1) steer(c, me, v.x, v.z);
          else st.press = st.t;
        }
        if (st.press >= 0) {
          const k = st.t - st.press;
          c.a = k < 24 && k % 8 < 2;
          if (k > 60) st.press = -1;
        }
        break;
      }
      case 'tackle': {
        if (!live) break;
        const v = pl(m, run.mem.victim);
        const d = steer(c, me, v.x, v.z);
        if (unmet(run, 'tackle')) {
          if (st.press < 0 && d < 2.2) st.press = st.t;
          c.b = st.press >= 0 && st.t - st.press < 2;
        } else {
          c.sprint = true;
          if (st.press < 0 && me.speed >= 6.2 && d < 3) st.press = st.t;
          c.a = st.press >= 0 && st.t - st.press < 2;
        }
        break;
      }
      case 'dodge': {
        // 상대가 휘두르면 맞기 직전(맞는 틱 2-3틱 전)에 피한다(L). 공이 있으면 스핀 무브, 없으면 구르기.
        // 절묘한 회피 뒤 반격 시간(counter) 안에 그 상대에게 다가가 때린다(J). 공이 있을 때는 수비 사이를 이리저리 몬다
        for (const e of m.events) {
          if (e.type === 'swing' && pl(m, e.by).team === 1 && dist(pl(m, e.by), me.x, me.z) < (me.hasBall ? 4 : 3) && st.pendingC < st.t) {
            const startup = { jab: 4, hook: 5, roundhouse: 7, barge: 3, slide: 5 }[e.kind] || 4;
            st.pendingC = me.hasBall ? st.t : st.t + Math.max(0, startup - 3);
            st.att = e.by;
          }
          if (e.type === 'perfectDodge' && e.by === id) st.lastOwner = e.against;
        }
        // 그 상대 쪽으로 피한다 — 피하지 않았으면 맞았을 공격이어야 절묘한 회피다 (멀어지는 쪽으로 구르면 그냥 빗나간다)
        if (st.pendingC >= 0 && st.t >= st.pendingC && st.t - st.pendingC <= 1) { c.c = true; if (st.att >= 0) steer(c, me, pl(m, st.att).x, pl(m, st.att).z); break; }
        if (st.pendingC >= 0 && st.t - st.pendingC > 1) st.pendingC = -1;
        if (me.counter > 0 && st.lastOwner >= 0 && !me.hasBall) {
          // 반격은 누구에게든 된다: 피한 상대가 멀어졌으면 가장 가까운 상대에게
          let tgt = pl(m, st.lastOwner); let bd = dist(tgt, me.x, me.z);
          for (let k = 5; k < 10; k++) { const o = pl(m, k); const dk = dist(o, me.x, me.z); if (!o.isGK && o.state !== 'down' && o.state !== 'out' && dk < bd - 0.3) { tgt = o; bd = dk; } }
          const d = steer(c, me, tgt.x, tgt.z);
          c.a = d < 1.1 && st.t % 3 === 0;
        } else if (me.hasBall) {
          c.mx = 0.5 * Math.sign(Math.sin(st.t / 50)); c.mz = 0.4 * Math.cos(st.t / 35);
        } else if (Math.hypot(b.x - me.x, b.z - me.z) > 1.5) steer(c, me, b.x, b.z, 0.6);
        break;
      }
      case 'special': {
        if (!live || st.used >= 0) { if (st.used >= 0 && st.t - st.used < 10) { c.s = true; c.mx = 1; } break; }
        const want = nextGoal(run);
        if (want === 'spDefense' && !me.hasBall && run.since >= 3) st.used = st.t;
        else if ((want === 'spShot' || want === 'spDribble') && me.hasBall) st.used = st.t;
        if (st.used >= 0) { c.s = true; c.mx = want === 'spDefense' ? 0 : 1; }
        break;
      }
      case 'clash': {
        const pr = m.prompt;
        if (pr && pr.team === 0 && pr.pressed < 0 && pr.ideal - m.simTick <= 1) c.s = true;
        if (m.clash && m.clash.stage === 'struggle') c.s = st.t % 2 === 0;
        break;
      }
      default: break;
    }
    return c;
  };
}

// ── 저장 (herokick.practice) ───────────────────────────────────────────────────

const SAVE_KEY = 'practice';

/**
 * 과제별 기록 → { [drillId]: { done: bool, bestSec: number|null, clears: int } }. 모르는 과제 열쇠는 버리고,
 * 틀린 값(음수 · 수가 아닌 시간 · 제한 시간보다 긴 기록)은 없는 것으로 본다. 통과했으면 통과 횟수는 적어도 1.
 */
export function loadPracticeRecords(save) {
  const r = save ? save.get(SAVE_KEY, null) : null;
  const drills = r && r.drills && typeof r.drills === 'object' && !Array.isArray(r.drills) ? r.drills : {};
  const out = {};
  for (const d of DRILLS) {
    const x = Object.prototype.hasOwnProperty.call(drills, d.id) && drills[d.id] && typeof drills[d.id] === 'object' ? drills[d.id] : null;
    const done = !!(x && x.done === true);
    const best = x && typeof x.bestSec === 'number' && Number.isFinite(x.bestSec) && x.bestSec > 0 && x.bestSec <= d.limitSec ? x.bestSec : null;
    const clears = x && Number.isInteger(x.clears) && x.clears >= 0 ? x.clears : 0;
    out[d.id] = { done, bestSec: done ? best : null, clears: done ? Math.max(1, clears) : 0 };
  }
  return out;
}

/** 기록 한 줄의 글자 (최고 기록이 없으면 통과 횟수만) — text.js 열쇠와 값 */
export function recordLine(rec) {
  if (!rec || !rec.done) return { key: 'practice.noRecord', vars: null };
  return rec.bestSec === null ? { key: 'practice.bestNoTime', vars: { n: rec.clears } } : { key: 'practice.best', vars: { s: rec.bestSec, n: rec.clears } };
}

/**
 * 끝난 과제를 기록한다 (통과했을 때만 고친다) → { record, newBest }.
 * herokick.practice = { v: 1, drills: { [drillId]: { done, bestSec, clears } } } — bestSec 은 통과까지 걸린 진행 시간(초, 소수 첫째 자리).
 */
export function recordDrill(save, run) {
  const all = loadPracticeRecords(save);
  const cur = all[run.drill];
  if (!run || run.status !== 'passed') return { record: cur, newBest: false };
  const sec = Math.round((run.ticks / TPS) * 10) / 10;
  const newBest = cur.bestSec === null || sec < cur.bestSec;
  const record = { done: true, bestSec: newBest ? sec : cur.bestSec, clears: cur.clears + 1 };
  if (save) {
    save.update(SAVE_KEY, (old) => {
      const drills = old && old.drills && typeof old.drills === 'object' ? { ...old.drills } : {};
      drills[run.drill] = record;
      return { v: 1, drills };
    });
  }
  return { record, newBest };
}

/** 통과한 과제 수 (메뉴의 "수련 3 / 10") */
export function practiceDoneCount(save) {
  const r = loadPracticeRecords(save);
  return DRILLS.filter((d) => r[d.id].done).length;
}

/** 수련할 팀의 이름 (드림팀이면 그 이름) — 화면의 작은 글자 */
export function practiceTeamName(home) {
  if (home && typeof home === 'object') return resolveTeam(home).name;
  try { return getTeam(home).name; } catch { return ''; }
}

/** 영웅 이름 (필살기 목록의 머리) */
export function heroName(heroId) {
  try { return getHero(heroId).name; } catch { return ''; }
}
