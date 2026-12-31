// src/ui/practice.js — 연습과 수련 과제 12개 (GDD 16.1, ARCHITECTURE 8.1 · 8.7 · 11.4 · 12.6절). 담당 ui (모드 로직).
//# allFunctionsCalledOnLoad
//
// 화면이 없는 순수 로직이다. 경기 장면은 수련 경기(drillIntent)를 열고, 매 sim.step 바로 뒤에 drillTick(run, match, sim) 을 부른다.
// drillTick 은 match 의 상태와 그 틱의 match.events 만 읽어 과제의 셈을 올리고, 과제 장면(선수 자리 · 공)을 놓을 때는
// 계약의 sim.debugScenario(8.7절) 만 쓴다. run 이 'passed' 나 'failed' 가 되면 장면이 경기를 닫고 recordDrill 로 저장한다.
//
//   Drill { id, n, dummy, difficulty, infiniteKi, limitSec, goals: [{ id, need, unit }] }   글자는 data/text_practice.js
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

import { BALANCE, getTeam, getHero, getPitch, getSpecial, heroSpecials, listTeams, resolveTeam } from '../data/index.js';
import { abilityOf } from '../data/abilities.js';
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
// 띄워 주는 공 (⑤): 지나가는 높이 m — low 는 가위차기 구간의 위 끝까지 모두 발로 차는 높이의 가운데, high 는 그 위(발로 차는 구간이 끝난 곳)부터
// 헤딩 위 끝까지의 가운데. speed = 수평 빠르기 m/s (사람이 보고 누를 틈이 나게 크로스보다 느리다)
const AE = BALANCE.aerial;
const FOOT_TOP = Math.max(AE.header.yMin, AE.scissor.yMax);
const TOSS = Object.freeze({ low: (AE.minBallY + FOOT_TOP) / 2, high: (FOOT_TOP + AE.header.yMax) / 2, speed: 9 });
const GLIDE_TICKS = 26;     // ⑧ 그 상대가 다시 달려들 자리까지 물러서는 틱 (한 번에 옮기면 6 m 를 순간이동해 보인다)
const DODGE_GAP = 6;        // ⑧ 덤비는 상대가 달려 나오는 거리 m: 보고 피할 틈이 나면서 덤비기 전에 빠르기가 붙는다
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
 * 수련 과제 12개 (GDD 16.1 의 차례, ⑪ ⑫ 는 POLISH_SPEC 7.5). dummy · difficulty 는 상대(팀 1) 허수아비, infiniteKi 는 기력 무한.
 * goals 의 need 를 모두 채우면 통과, limitSec 초(진행 시간)가 지나면 실패. unit 'm' 는 거리(미터).
 * 이름 · 설명 · 목표 · 한 줄 안내 글자: data/text_practice.js 의 'practice.drill.<id>' · 'practice.drill.<id>.desc' ·
 * 'practice.goal.<id>.<goal>' · 'practice.how.<id>.<goal>' (단추 이름은 화면이 지금 배치로 채운다).
 */
export const DRILLS = Object.freeze([
  drill('move', 1, { limitSec: 60, goals: [['run', 40, 'm'], ['sprint', 15, 'm'], ['cutback', 2]] }),
  drill('pass', 2, { limitSec: 90, goals: [['short', 3], ['long', 2]] }),
  drill('shot', 3, { limitSec: 90, goals: [['charged', 2], ['perfect', 1], ['goal', 1]] }),
  drill('curve', 4, { limitSec: 90, goals: [['curve', 2], ['curveGoal', 1]] }),
  drill('aerial', 5, { limitSec: 120, goals: [['header', 1], ['volley', 1]] }),
  drill('combo', 6, { limitSec: 90, goals: [['combo', 2]] }),
  drill('tackle', 7, { limitSec: 90, goals: [['tackle', 2], ['barge', 1]] }),
  drill('dodge', 8, { limitSec: 180, dummy: 'defend', difficulty: 'legend', infiniteKi: false, goals: [['dodge', 2], ['perfect', 1], ['counter', 1]] }),
  drill('special', 9, { limitSec: 120, goals: [['spShot', 1], ['spDribble', 1], ['spDefense', 1]] }),
  drill('clash', 10, { limitSec: 150, goals: [['save', 2], ['perfect', 1]] }),
  drill('cross', 11, { limitSec: 120, goals: [['cross', 2], ['header', 1]] }),
  drill('guard', 12, { limitSec: 90, dummy: 'attack', difficulty: 'easy', infiniteKi: false, goals: [['steal', 2]] }),
]);
/** 코치의 '30초 해 보기' (POLISH_SPEC 7.5): 같은 과제를 목표 절반 · 30초로. 과제의 목록 · 기록에는 없다 */
const SHORT_SEC = 30;

const TAKES = Object.freeze(['ab_cut', 'ab_clean']);      // 상대가 공을 가지고 시작하는 기술
const MISSED = Object.freeze({ ab_phantom: 'wait', ab_step: 'wait', ab_roulette: 'wait', ab_burst: 'open', ab_through: 'pass' });      // 기술은 나왔는데 이루지 못한 까닭. 없으면 슛이 빗나간 것
/** 도전 모드 상점의 '써 보기' (SHOP_SPEC 4.13): 산 적 없는 기술도 30초 동안 써 본다. 과제가 아니므로 목록 · 기록 · 통과에 없고, 센 수만 보인다 */
const TRIAL = drill('abil', 0, { limitSec: 30, dummy: 'defend', goals: [['use', 99]] });

/** id → Drill (없으면 던진다) */
export function getDrill(id) {
  const d = id === TRIAL.id ? TRIAL : DRILLS.find((x) => x.id === id);
  if (!d) throw new Error('practice: unknown drill ' + id);
  return d;
}

/** 과제의 글자 열쇠 → { name, desc, goals: { [goalId]: key }, how: { [goalId]: key } } */
export function drillKeys(id) {
  const d = getDrill(id);
  const goals = {}; const how = {};
  for (const g of d.goals) { goals[g.id] = 'practice.goal.' + d.id + '.' + g.id; how[g.id] = 'practice.how.' + d.id + '.' + g.id; }
  return { name: 'practice.drill.' + d.id, desc: 'practice.drill.' + d.id + '.desc', goals, how };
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
 * 설정의 다시 보기 · 받기 도움 · 필살 슛 보여 주기는 flow.js (withReplay) 가 options 에 넣는다.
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

/**
 * 수련 과제를 여는 Intent (12.6절) → { type: 'match', config, context: { mode: 'practice', cup: null, lesson: drillId } }. opts 는 drillConfig 의 것 그대로.
 * 코치의 '30초 해 보기' (POLISH_SPEC 7.5)만 더 넘기는 칸: team = 내 팀 (home 과 같은 모양), mySlot = 내 선수의 칸, back = { me, career, slot } 끝나고 돌아갈 도전 모드의 저장,
 * short = 짧은 길(목표 절반 · 30초, 기록하지 않는다): context.short 를 createDrillRun 이 받는다. back 이 있으면 context.trial 을 단다: 끝나면 screens/practice.js 의 afterPractice 가 그 저장으로 돌아간다.
 */
export function drillIntent(drillId, opts = {}) {
  const { team, mySlot, back } = opts;
  const config = drillConfig(drillId, team ? { ...opts, home: team } : opts);
  if (mySlot >= 0) config.options.mySlot = mySlot;
  const context = { mode: 'practice', cup: null, lesson: drillId };
  if (opts.short) context.short = true;
  if (back) context.trial = { id: drillId, me: back.me, career: back.career, slot: back.slot, drill: drillId };
  return { type: 'match', config, context };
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

/**
 * 써 보기 경기의 Intent (ui/career.js tryOut). id = 기술이나 필살기, config = 도전 모드의 경기 설정, back = { career, slot, venue, pow 필살기의 힘 } 끝나고 돌아갈 저장.
 * 내 선수는 그 기술 하나만(3단계로), 필살기면 그것을 가진다. 공을 뺏는 기술은 상대가 공을 가지고 시작한다.
 */
export function trialIntent(id, config, back) {
  const ab = id.startsWith('ab_'), kind = ab ? '' : getSpecial(id).kind;
  const lineup = config.home.lineup.map((d, i) => {
    const { abil, abilHand, ...x } = d;
    if (i !== config.options.mySlot) return x;
    return ab ? { ...x, abil: [[id, 3]] } : { ...x, specials: { ...x.specials, [kind]: id }, spPow: { ...x.spPow, [kind]: back.pow } };
  });
  const c = { ...config, home: { ...config.home, lineup }, mode: 'practice', difficulty: ['normal', TRIAL.difficulty], practice: { infiniteKi: true, dummy: TAKES.includes(id) || /^c_(defense|save)/.test(id) ? 'attack' : TRIAL.dummy, noClock: true }, options: { ...config.options, autoSwitch: 'assist', intro: false } };
  return { type: 'match', config: c, context: { mode: 'practice', cup: null, lesson: TRIAL.id, venue: back.venue, trial: { id, me: config.options.mySlot, career: back.career, slot: back.slot } } };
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
 * 새 진행 상태. opts = { home, scheme, device }. home = 수련할 팀(drillConfig 와 같은 것) — 팀에 없는 기술의 목표는 need 0 으로 둔다
 * (필살 돌파를 가진 영웅이 없는 드림팀의 ⑨ 과제). short = 짧은 길(목표 절반 · 30초), mine = 내 선수의 칸(도전 모드): 장면마다 그 선수로 시작한다. scheme · device = 사람의 조작 방식 · 장치 (지금은 과제가 이것으로 갈리지 않는다).
 */
export function createDrillRun(drillId, opts = {}) {
  const d = getDrill(drillId);
  const goals = d.goals.map((g) => ({ id: g.id, need: opts.short ? Math.ceil(g.need / 2) : g.need, n: 0 }));
  if (d.id === 'special' && !teamHasKind(opts.home, 'dribble')) goals.find((g) => g.id === 'spDribble').need = 0;
  return {
    v: 1, drill: d.id, status: 'running',
    ticks: 0, limit: (opts.short ? SHORT_SEC : d.limitSec) * TPS, short: !!opts.short,
    goals,
    stage: 'serve', wait: 0, since: 0, served: 0, last: NONE,
    mem: { actor: NONE, swing: NONE, until: NONE, drop: false, done: false, pass: null, shot: null, free: 0, lost: 0, dctrl: NONE, x: 0, z: 0, cross: '', glide: 0, yaw: 0, victim: NONE, carrier: NONE, shooter: 0, servedAt: 0, trial: opts.trial ? opts.trial.id : '', me: opts.trial ? opts.trial.me : NONE, mine: opts.mine > 0 ? opts.mine : NONE },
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

/** 써 보기: 방금 한 것이 왜 그 기술이 되지 않았는가 → 글의 열쇠 끝 | ''. 잠깐만 말한다 */
export const trialWhy = (run, m) => { const M = run.mem; return M && M.why && m.tick - M.whyAt > 12 && m.tick - M.whyAt < 170 ? M.why : ''; };
/** 아직 남은 목표 중 첫째 id (없으면 null) — 경기 위의 판이 이 목표의 한 줄 안내를 보인다 */
export function nextGoal(run) {
  const g = run.goals.find((x) => x.n < x.need);
  return g ? g.id : null;
}

// ── 경기 상태 읽기 ─────────────────────────────────────────────────────────────

const pl = (m, id) => m.players[id];
const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const ballSpeed = (b) => Math.hypot(b.vx, b.vz);

export function ready(m) {
  return m.phase === 'play' && !m.cine && !m.clash && !m.prompt && m.ball.mode !== 'special';
}

function ownerTeam(m) {
  const b = m.ball;
  if ((b.mode === 'owned' || b.mode === 'held') && b.owner >= 0) return pl(m, b.owner).team;
  return NONE;
}

/** 공을 다루는 시도가 끝났는가: 골 · 골키퍼가 잡음 · 상대가 가짐 · 멈춘 공 */
export function attemptOver(m, run) {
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
export function nextOpponent(m, run, prefer = [9, 8, 7, 6]) {
  const free = prefer.filter((id) => { const s = pl(m, id).state; return s === 'idle' || s === 'move'; });
  if (!free.length) return NONE;
  const k = free.indexOf(run.mem.victim);
  return free[(k + 1) % free.length];
}

// ── 장면 만들기 (debugScenario 에 줄 것들) ───────────────────────────────────────

export const place = (id, x, z, yaw) => ({ type: 'place', player: id, x, z, yaw });
export const give = (id) => ({ type: 'give', player: id });

/** ⑧ 상대가 앞으로 DODGE_GAP 만큼 미끄러져 물러선다 (한 틱에 한 걸음, 끝이 느리다). 마지막 걸음에 공을 돌려준다 */
function backOff(run, m, actor) {
  const M = run.mem; const me = pl(m, actor); const v = pl(m, M.victim);
  if (v.state !== 'idle' && v.state !== 'move') { M.glide = 0; return null; }          // 그새 쓰러졌으면 처음부터
  M.glide -= 1;
  const left = M.glide / GLIDE_TICKS; const k = 1 - left * left;
  const gx = Math.sin(M.yaw) * DODGE_GAP; const gz = Math.cos(M.yaw) * DODGE_GAP;           // 방향은 물러서기 시작한 때의 앞쪽 (사람이 몸을 돌려도 따라 돌지 않는다)
  const step = { type: 'place', player: v.id, x: me.x + M.x + (gx - M.x) * k, z: me.z + M.z + (gz - M.z) * k, yaw: Math.atan2(me.x - v.x, me.z - v.z), glide: true };
  return { scenarios: [step, ...(M.glide === 0 && !me.hasBall ? [give(actor)] : [])], done: M.glide === 0 };
}

/**
 * 띄워 주는 공 (⑤): from {x, y, z} 에서 to {x, z} 쪽으로 수평 speed m/s 로 떠나 to 위를 높이 h m 로 지나가는 'ball' 장면.
 * 위쪽 빠르기는 그 경기장의 중력 · 공기 저항으로 푼다 — 값이 바뀌어도 발리 · 헤딩 높이가 그대로다.
 */
export function toss(m, from, to, h, speed) {
  const ph = getPitch(m.cfg.pitch).physics;
  const dx = to.x - from.x; const dz = to.z - from.z; const d = Math.hypot(dx, dz) || 1;
  let ticks = 0;                                             // to 위를 지나기까지의 틱
  const over = (vy0) => {
    let s = 0; let y = from.y; let vh = speed; let vy = vy0;
    for (let i = 0; i < 4 * TPS && s < d; i++) {
      ticks = i + 1;
      const k = ph.airDrag * Math.hypot(vh, vy) / TPS;
      vh -= vh * k; vy -= vy * k + ph.gravity / TPS;
      s += vh / TPS; y += vy / TPS;
    }
    return y;
  };
  let v0 = 0; let y0 = over(v0); let v1 = 12; let y1 = over(v1);
  for (let i = 0; i < 4 && Math.abs(y1 - h) > 0.01 && y1 !== y0; i++) {
    const v = v1 + (h - y1) * (v1 - v0) / (y1 - y0);
    v0 = v1; y0 = y1; v1 = v; y1 = over(v);
  }
  return { type: 'ball', x: from.x, y: from.y, z: from.z, vx: dx / d * speed, vy: v1, vz: dz / d * speed, ticks };
}

/** 과제에 끼지 않는 선수를 비켜 세운다. keep = 그대로 둘 id 들 */
export function parkAll(m, keep) {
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
export function keepAway(m, actor) {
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

// 과제마다: count(run, m, e, actor) — 사건 하나를 센다 · serve(run, m, actor) → { scenarios, done } · again(run, m) → 다시 놓을 때인가 ·
// live(run, m, actor) → 진행 중에 더 놓을 장면 (없으면 null)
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
        // 띄운 공 · 크로스 · 스루 · 20 m 넘는 패스 = long, 땅볼과 센 땅볼 = short
        bump(run, e.long || e.kind === 'lob' || e.kind === 'cross' || e.kind === 'through' ? 'long' : 'short');
        run.mem.pass = { ...run.mem.pass, done: true };
      }
    },
    serve(run, m, actor) {
      const [s, l] = mates(m, actor);
      return {
        scenarios: [
          ...parkAll(m, [actor, s, l]),
          place(actor, -8, 0, PI2), place(s, -1, 4, -PI2), place(l, 6, -9, -PI2),
          ...[6, 7, 8, 9].map((id, i) => place(id, lineX(14 + 2 * i), wideZ(13), -PI2)),      // 먼 동료 뒤의 상대가 긴 패스를 끊지 않게 (넷째도 골라인에서 2 m 안쪽)
          give(actor),
        ],
        done: true,
      };
    },
    again(run, m) {
      if (run.mem.pass && run.mem.pass.done) return true;
      if (run.mem.pass && m.tick - run.mem.pass.t > 200) return true;          // 빗나간 공을 오래 기다리지 않는다 (긴 로빙을 쫓아가 받아도 3초면 된다)
      return attemptOver(m, run) || run.mem.lost > 60;
    },
  },

  shot: {
    count(run, m, e, actor) {
      if (e.type === 'shot' && e.by === actor) {
        run.mem.shot = { by: e.by, t: m.tick, curved: false };
        if (e.charge >= 0.5) bump(run, 'charged');
        if (e.perfect) bump(run, 'perfect');
      } else if (e.type === 'goal' && e.team === 0 && !e.own && e.scorer === actor) bump(run, 'goal');      // 필살 슛으로 넣은 골도 골이다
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
        // 종류는 sim 이 공의 높이와 몸 방향으로 고른다: 발로 찬 것(발리 · 가위차기 · 오버헤드)과 머리로 받은 것(헤딩 · 다이빙 헤딩)
        if (e.kind === 'volley' || e.kind === 'scissor' || e.kind === 'overhead') bump(run, 'volley');
        else if (e.kind === 'header' || e.kind === 'diving') bump(run, 'header');
      }
    },
    serve(run, m, actor) {
      // 옆줄 쪽에서 띄운 공. 높게 오면 헤딩, 낮게 오면 발리 — 남은 목표에 맞춰 띄운다. 높은 공은 동료의 크로스로 넣어 경기와 같은 고리(hint.hd)가 뜬다.
      // 낮은 공은 그냥 흐른 공이다: 크로스로 넣으면 받기 도움이 머리 높이의 자리로 데려가 발리가 나오지 않는다
      const high = unmet(run, 'header') ? true : unmet(run, 'volley') ? false : run.served % 2 === 1;
      run.mem.cross = high ? 'high' : 'low';
      const to = { x: midX(11), z: 0 };
      const from = { x: midX(11.4), y: 0.8, z: wideZ(-9.5) };
      const ball = toss(m, from, to, high ? TOSS.high : TOSS.low, TOSS.speed);
      const mate = mates(m, actor)[0];
      if (high) ball.pass = { kind: 'cross', from: mate, to: actor, tx: to.x, tz: to.z, ty: TOSS.high, ticks: ball.ticks };
      return { scenarios: [...parkAll(m, [actor, mate]), place(actor, to.x, to.z, PI2), place(mate, from.x, from.z - 1.5, 0), ball], done: true };
    },
    again(run, m) {
      const shot = run.mem.shot && run.mem.shot.t >= run.mem.servedAt;
      if (shot) return RULES.shot.again(run, m);              // 골대를 맞고 우리 발밑으로 온 공에서 멈추지 않게 (찬 뒤의 규칙은 ③ 과 같다)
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
      // 공은 맞지 않을 다른 상대에게 준다: 맞는 상대가 공을 가지면 첫 타에 공이 떠서 다음 누름이 슛 · 패스가 된다.
      // 카메라가 공을 따라가므로 그 상대는 주먹이 닿지 않으면서 싸움과 한 화면에 드는 자리에 세운다.
      const h = [6, 7, 8, 9].find((id) => id !== v && pl(m, id).state !== 'out');
      return { scenarios: [...parkAll(m, [actor, v, h]), place(actor, -2, 0, PI2), place(v, -0.4, 0, -PI2), place(h, 3.5, -4, -PI2), give(h)], done: true };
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
      // 공을 노린 태클은 셋 다 'tackle' 사건을 낸다 (PLAY3 2.3): how = 'slide' (없으면 슬라이딩) · 'strike' 발 뻗기 · 'barge' 어깨치기.
      // 타격 · 어깨치기는 'hit' 도 함께 나므로 빼앗기는 'tackle' 로만, 어깨치기는 'hit' 로만 센다 (한 번을 두 번 세지 않게)
      if (e.type === 'tackle' && e.by === actor && e.how !== 'barge') {
        if (e.result === 'clean' || e.result === 'ball') bump(run, 'tackle');
        run.mem.done = true;
      } else if (e.type === 'hit' && e.attacker === actor && e.source === 'barge') {
        bump(run, 'barge');
        run.mem.done = true;
      }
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
    // 공을 가진 선수에게 앞에서 상대 하나가 달려들어 슬라이딩 · 어깨치기를 건다 — 멀리서부터 보이므로 사람이 보고 피할 수 있다.
    // AI 는 달려드는 동안에만 가끔 덤비고 붙으면 지키고 선다. 그러면 그 상대만 앞으로 물려 다시 달려들게 한다: 사람은 옮기지 않고
    // 공을 잃었을 때만 발밑에 돌려준다 (통째로 다시 놓으면 화면이 2초마다 튄다).
    keepAway: true,
    count(run, m, e, actor) {
      if (e.type === 'dodge' && e.by === actor && (e.kind === 'roll' || e.kind === 'spin')) bump(run, 'dodge');
      else if (e.type === 'perfectDodge' && e.by === actor) {
        bump(run, 'perfect');
        run.mem.drop = unmet(run, 'counter');
        run.mem.until = run.since + BALANCE.combat.perfectDodge.counterTicks;
      } else if (e.type === 'hit' && e.attacker === actor && (e.counter || run.since <= run.mem.until)) {
        // 첫 주먹이 빗나가도 반격 시간 안에 맞히면 친다 (sim 의 반격 보너스는 첫 타격에만 붙는다)
        bump(run, 'counter');
        run.mem.until = NONE; run.mem.done = true;
      }
      else if (e.type === 'swing' && e.by === run.mem.victim) run.mem.swing = run.since;
    },
    /** 절묘한 회피를 해냈는데 반격이 남았으면 공을 옆으로 흘린다: 공을 가지면 타격 단추가 패스 · 슛이라 반격이 안 된다 */
    live(run, m, actor) {
      if (!run.mem.drop) return null;
      run.mem.drop = false;
      const me = pl(m, actor);
      if (!me.hasBall) return null;
      const side = me.z > 0 ? -1 : 1;
      return [{ type: 'ball', x: me.x, y: 0.12, z: me.z + side * 1.2, vx: 0, vy: 0, vz: side * 11 }];
    },
    serve(run, m, actor) {
      if (run.mem.glide > 0) return backOff(run, m, actor);
      const s = pl(m, actor).state;
      if (s !== 'idle' && s !== 'move') return null;          // 맞고 쓰러졌으면 일어난 뒤에
      const me = pl(m, actor);
      const x = me.x + Math.sin(me.yaw) * DODGE_GAP; const z = me.z + Math.cos(me.yaw) * DODGE_GAP;
      const stay = run.served > 0 && Math.abs(x) < BALANCE.field.halfLength - 2 && Math.abs(z) < BALANCE.field.halfWidth - 2;
      const v = run.mem.victim >= 0 ? pl(m, run.mem.victim) : null;
      const c = stay && v && (v.state === 'idle' || v.state === 'move') ? v.id : nextOpponent(m, run, [7, 8, 9, 6]);
      if (c === NONE) return null;
      run.mem.victim = c;
      run.mem.done = false; run.mem.drop = false; run.mem.swing = NONE; run.mem.until = NONE; run.mem.held = 0;
      if (stay && v && c === v.id && dist(v, me.x, me.z) < DODGE_GAP + 2) {          // 붙어 선 그 상대는 걸어 물러난다. 다른 상대가 나설 차례면 그 자리에 세운다
        run.mem.glide = GLIDE_TICKS; run.mem.x = v.x - me.x; run.mem.z = v.z - me.z; run.mem.yaw = me.yaw;
        return { scenarios: parkAll(m, [0, 1, 2, 3, 4, c]), done: false };
      }
      if (stay) return { scenarios: [...parkAll(m, [0, 1, 2, 3, 4, c]), place(c, x, z, me.yaw + Math.PI), ...(me.hasBall ? [] : [give(actor)])], done: true };
      return { scenarios: [...parkAll(m, [actor, c]), place(actor, -8, 0, PI2), place(c, -8 + DODGE_GAP, 0, -PI2), give(actor)], done: true };
    },
    again(run, m) {
      if (run.mem.done) return true;
      if (run.since <= run.mem.until) return false;           // 반격할 틈은 끊지 않는다
      if (run.mem.swing >= 0) return run.since - run.mem.swing > 50;
      const v = pl(m, run.mem.victim); const me = pl(m, m.teams[0].ctrl);
      run.mem.held = dist(v, me.x, me.z) < BALANCE.ai.defend.contain[1] ? run.mem.held + 1 : 0;      // 붙어서 지키고만 서 있다
      return run.mem.lost > 20 || run.mem.free > 45 || run.mem.held > 8 || run.since > 180;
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

  // 써 보기: 내 선수에게 그 기술이 나오기 좋은 장면을 놓아 준다. 왜 안 되었는지(T.why)는 화면이 한 줄로 말한다 (trialWhy)
  abil: {
    count(run, m, e) {
      const T = run.mem, hit = e.type === 'ability' ? e.stage === 'end' && e.ok && e.hum && e.id === T.trial : e.type === 'special' && e.phase === 'release' && e.by === T.me;
      if (hit) { bump(run, 'use'); T.done = true; T.why = ''; }
      if (e.type === 'shot' && e.by === T.me) {
        T.shot = { by: e.by, t: m.tick };
        const A = abilityOf(T.trial);
        if (A && A.cat === 'shot' && !T.done && !(T.why === 'wide' && T.whyAt === m.tick)) { T.why = A.from && e.dist < A.from ? 'near' : T.trial === 'ab_banana' ? 'curl' : T.trial === 'ab_cannon' ? 'full' : e.over ? 'late' : 'gold'; T.whyAt = m.tick; }
      }
      if (e.type === 'ability' && e.stage === 'end' && !e.ok && e.hum && e.id === T.trial && !T.done) { T.why = MISSED[T.trial] || 'wide'; T.whyAt = m.tick; }
    },
    serve(run, m, actor) {
      const M = run.mem, me = M.me, id = M.trial, state = pl(m, me).state;
      if (state !== 'idle' && state !== 'move') return null;
      const foe = nextOpponent(m, run, [7, 8, 9, 6]);
      if (foe === NONE) return null;
      if (actor !== me && me > 0) return { scenarios: [give(me)], done: false };          // 공을 주면 자동 전환이 내 선수로 바꾼다
      M.victim = foe; M.done = false; M.shot = null; M.pass = null;
      const z = [0, -3, 3][run.served % 3], other = [6, 7, 8, 9].find((x) => x !== foe), far = (d) => BALANCE.field.halfLength - d;
      const set = (keep, ...list) => ({ scenarios: [...parkAll(m, [me, ...keep]), ...list], done: true });
      if (/^c_save/.test(id)) return set([foe], place(foe, midX(-8), z, -PI2), give(foe));
      if (id === 'ab_clean' || /^c_defense/.test(id)) return set([foe], place(me, id === 'ab_clean' ? -5 : -6, 0, PI2), place(foe, -1, 0, -PI2), give(foe));
      if (id === 'ab_cut') {
        // 컴퓨터는 막힌 길로는 주지 않으므로 상대의 패스를 놓아 준다: 길에서 한 걸음 떨어져 서 있다가 다가가면 끊는다
        const w = run.served % 2 ? 1 : -1, from = { x: 5, z: wideZ(-9 * w) }, to = { x: -1, z: wideZ(9 * w) }, d = Math.hypot(to.x - from.x, to.z - from.z), ux = (to.x - from.x) / d, uz = (to.z - from.z) / d, s = d * 0.62;
        const off = run.served ? 1.6 : 1.2;      // 첫 패스는 한 걸음이면 닿는다
        const v = Math.sqrt(81 + 2 * getPitch(m.cfg.pitch).physics.slideDecel * s);      // 내 앞을 9 m/s 로 지나간다 (어느 바닥에서나)
        const ball = { type: 'ball', x: from.x + ux * 0.6, y: 0.12, z: from.z + uz * 0.6, vx: ux * v, vy: 0, vz: uz * v, pass: { kind: 'cross', from: foe, to: other, tx: to.x, tz: to.z, ty: 0.12, ticks: (d / v) * TPS * 1.2 } };
        return set([foe, other], place(me, from.x + ux * s - Math.abs(uz) * off, from.z + uz * s + ux * w * off, PI2), place(foe, from.x, from.z, Math.atan2(ux, uz)), place(other, to.x, to.z, Math.atan2(-ux, -uz)), ball);
      }
      if (id === 'ab_head') {
        const mate = mates(m, me)[0], to = { x: midX(11), z: 0 }, from = { x: midX(11.4), y: 0.8, z: wideZ(-9.5) }, ball = toss(m, from, to, TOSS.high, TOSS.speed);
        ball.pass = { kind: 'cross', from: mate, to: me, tx: to.x, tz: to.z, ty: TOSS.high, ticks: ball.ticks };
        return set([mate], place(me, to.x, to.z, PI2), place(mate, from.x, from.z - 1.5, 0), ball);
      }
      if (id === 'ab_through') { const [a, b] = mates(m, me); return set([a, b, foe], place(me, -6, 0, PI2), place(a, 0, wideZ(5), PI2), place(b, 1, wideZ(-6), PI2), place(foe, 2, 0, -PI2), give(me)); }
      if (id === 'ab_burst') return set([], place(me, midX(-10), z, PI2), give(me));
      if (id === 'ab_roulette') return set([foe, other], place(me, -6, 0, PI2), place(foe, -1.5, -1.5, -PI2), place(other, -1, 2, -PI2), give(me));
      if (id === 'ab_cannon') return set([foe], place(me, midX(8), z, PI2), place(foe, midX(14), z, -PI2), give(me));
      if (id === 'ab_knuckle' || id === 'ab_long') return set([], place(me, far(id === 'ab_long' ? 26 : 22), z, PI2), give(me));      // 18 m · 16 m 밖에서 차야 하므로 몇 걸음 달려 들어올 자리를 남긴다
      if (id === 'ab_banana' || /^c_shot/.test(id)) return set([], place(me, midX(9), run.served % 2 ? 5 : -5, PI2), give(me));
      return set([foe], place(me, -7, 0, PI2), place(foe, -1, 0, -PI2), give(me));
    },
    again(run, m) {
      const M = run.mem, shot = M.shot && M.shot.t >= M.servedAt, takes = TAKES.includes(M.trial) || /^c_(defense|save)/.test(M.trial);
      if (shot) return RULES.shot.again(run, m);
      if (M.done) return run.since > 90 && (M.lost > 20 || run.since > 150);
      if (M.trial === 'ab_cut' && run.since > 170 && ownerTeam(m) === 1) return true;                  // 지나간 패스는 기다리지 않고 다시 놓는다
      return takes ? (ownerTeam(m) === 0 && run.since > 90) || run.mem.free > 60 || run.since > (M.trial === 'ab_clean' ? 270 : 480) : attemptOver(m, run) || M.lost > 45 || run.since > 420;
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

  cross: {
    // 경기와 같은 한 줄기다: 옆에서 올리면 조종이 받는 동료로 넘어가고 머리 위에 고리(hint.hd)가 뜬다. 거기서 누르면 헤딩이다
    count(run, m, e, actor) {
      if (e.type === 'pass' && e.kind === 'cross' && e.by === actor) { bump(run, 'cross'); run.mem.pass = { by: e.by, t: m.tick }; }
      else if (e.type === 'shot' && e.by === actor) run.mem.shot = { by: e.by, t: m.tick, head: e.kind === 'header' || e.kind === 'diving' };
      else if (e.type === 'goal' && e.team === 0 && !e.own && run.mem.shot && run.mem.shot.head && e.scorer === run.mem.shot.by) bump(run, 'header');
    },
    serve(run, m, actor) {
      const [a, b] = mates(m, actor), w = run.served % 2 ? -1 : 1;
      // 상대는 가운데 줄까지 비켜 선다 (PARK1 은 크로스를 올리는 자리다)
      const away = [6, 7, 8, 9].map((id, i) => place(id, midX(-2 + 2 * i), wideZ(i % 2 ? 11 : -11), -PI2));
      return { scenarios: [...parkAll(m, [actor, a, b]), ...away, place(actor, lineX(14.5), wideZ(9 * w), -w * PI2 + PI2), place(a, lineX(14), wideZ(-1.5 * w), PI2), place(b, lineX(12), wideZ(4 * w), PI2), give(actor)], done: true };
    },
    again(run, m) {
      if (run.mem.shot && run.mem.shot.t >= run.mem.servedAt) return RULES.shot.again(run, m);
      if (run.mem.pass) return attemptOver(m, run) || m.tick - run.mem.pass.t > 150;
      return attemptOver(m, run) || run.mem.lost > 60 || run.since > 600;
    },
  },

  guard: {
    keepAway: true,
    count(run, m, e, actor) {
      // 어떤 태클이든(슬라이딩 · 발 뻗기 · 어깨치기) 공을 빼앗으면 친다. 필살 수비로 뺏어도 뺏은 것이다
      if (e.type === 'tackle' && e.by === actor) { if (e.result === 'clean' || e.result === 'ball') { bump(run, 'steal'); run.mem.done = true; } }
      else if (e.type === 'steal' && e.by === actor && e.how === 'special') { bump(run, 'steal'); run.mem.done = true; }
    },
    serve(run, m, actor) {
      const c = nextOpponent(m, run, [7, 8, 9, 6]), s = pl(m, actor).state;
      if (c === NONE || (s !== 'idle' && s !== 'move')) return null;
      run.mem.victim = c;
      run.mem.done = false;
      const z = [0, -4, 4][run.served % 3];
      // 상대의 기력은 비운다: 필살 슛의 컷인이 뺏는 연습을 끊지 않는다
      return { scenarios: [...parkAll(m, [actor, c]), { type: 'ki', team: 1, value: 0 }, place(actor, midX(-9), z * 0.5, PI2), place(c, midX(2), z, -PI2), give(c)], done: true };
    },
    again(run, m) {
      const c = pl(m, run.mem.victim), me = pl(m, m.teams[0].ctrl);
      if (run.mem.done) return run.since > 30;
      if (m.phase !== 'play' || m.ball.mode === 'held' || (ownerTeam(m) === 0 && run.since > 45)) return true;
      if (ownerTeam(m) === 1 && m.ball.owner !== c.id) return true;                      // 다른 상대에게 내줬다
      return c.x < me.x - 5 || run.mem.free > 40 || run.since > 480;                      // 나를 지나갔다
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
  else if (run.ticks >= run.limit || m.phase === 'ended') run.status = run.drill === TRIAL.id ? 'passed' : 'failed';      // 써 보기에는 실패가 없다
  if (run.status !== 'running') { run.mem.actor = T0.ctrl; return run; }

  // 4. 과제 장면: serve → live → (again) → reset 30틱 → serve
  if (run.stage === 'live') {
    run.since += 1;
    if (R.keepAway && sim && m.tick % 15 === 0 && m.phase === 'play' && ownerTeam(m) !== 0) {
      for (const sc of keepAway(m, T0.ctrl)) sim.debugScenario(m, sc);
    }
    if (R.live && sim) for (const sc of R.live(run, m, actor) || []) sim.debugScenario(m, sc);
    if (run.since > 3 && R.again(run, m)) { run.stage = 'reset'; run.wait = RESET_TICKS; }
  } else if (run.stage === 'reset') {
    if (live) run.wait -= 1;
    if (run.wait <= 0) run.stage = 'serve';
  }
  if (run.stage === 'serve' && ready(m) && sim && T0.ctrl >= 0) {
    // 도전 모드에서 왔으면 장면마다 내 선수로 시작한다: 공을 주면 자동 전환이 그 선수로 바꾼다 (격돌은 골키퍼의 일이고, 필살기 과제는 가진 사람을 스스로 고른다)
    const mine = run.mem.mine > 0 && T0.ctrl !== run.mem.mine && run.drill !== 'clash' && run.drill !== 'special';
    const s = !mine ? R.serve(run, m, T0.ctrl) : ['idle', 'move'].includes(pl(m, run.mem.mine).state) ? { scenarios: [give(run.mem.mine)], done: false } : null;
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
  const next = createDrillRun(run.drill, { ...opts, short: run.short });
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

const CB = BALANCE.combat;
const AERIAL_LEAD = Math.round(AE.windowTicks / 2);      // 접촉까지 이만큼 남았을 때 누르면 정확 (sim/shoot.js 와 같은 식). 동료의 크로스는 hint.hd 를 본다

function cmd() {
  return { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false, lob: false, through: false, mod1: false, mod2: false, shotMod: null };
}

function steer(c, from, x, z, scale = 1) {
  const dx = x - from.x; const dz = z - from.z; const d = Math.hypot(dx, dz) || 1;
  c.mx = (dx / d) * scale; c.mz = (dz / d) * scale;
  return d;
}

/** 공 없을 때의 단추: 조작 방식(cfg.controlScheme)마다 다르다. hit = 타격(달리면서 = 어깨치기 · 반격), slide = 슬라이딩 */
export function groundButtons(m) {
  return m.cfg.controlScheme === 'football' ? { hit: 'b', slide: 'lob' } : { hit: 'a', slide: 'b' };
}

/** 덤비는 상대 o 의 공격이 me 에게 닿기까지의 틱 어림. 공격 중이 아니거나 이미 지나갔으면 -1 */
function threatTicks(o, me) {
  const A = o.state === 'strike' ? CB.strikes.find((x) => x.id === o.sub) : o.state === 'slide' ? CB.slide : o.state === 'barge' ? CB.barge : null;
  if (!A || o.stateTick >= A.startup + A.active) return -1;
  const d = dist(o, me.x, me.z);
  if (d > 5) return -1;
  const pre = Math.max(0, A.startup - o.stateTick);
  if (o.state === 'strike') return d <= A.range + 0.6 ? pre : -1;
  const speed = o.state === 'slide' ? A.speedStart : Math.max(o.speed, A.minSpeed);
  return pre + Math.max(0, d - (A.length || A.radius)) / speed * TPS;
}

/** 자유 공이 (x, z) 에 가장 가까워지기까지의 틱 (수평 직선 어림). 멀어지는 중이면 -1 */
function etaTicks(b, x, z) {
  const v2 = b.vx * b.vx + b.vz * b.vz;
  if (v2 < 1) return -1;
  const t = ((x - b.x) * b.vx + (z - b.z) * b.vz) / v2;
  return t <= 0 ? -1 : t * TPS;
}

/**
 * 과제의 시범: 상태를 가진 함수 (match, run) → Command (8.2절의 입력 하나)를 돌려준다. match · run 은 읽기만 한다.
 * 화면의 "시범 보기"는 'script' 장치에 이어 준다: input.setScript(() => demo(ctx.match, run)). 시험(modes_proof)도 이것으로 통과를 보인다.
 * 단추는 그 경기의 조작 방식(groundButtons)을 따르고, 누르는 때는 정해 둔 틱이 아니라 sim 의 상태(게이지 · 공까지 남은 틱 · 상대의 휘두름)와
 * BALANCE 값으로 정한다 — 값이 바뀌어도 시범이 그대로 통한다.
 */
export function createDemo(drillId) {
  getDrill(drillId);
  const st = { t: 0, hold: 0, leg: 1, served: -1, used: false, was: false, foe: NONE };
  /** 새 누름: 조건이 이어지면 한 틱 걸러 다시 누른다 (누른 채로 있으면 sim 은 한 번만 친다) */
  const tap = (want) => { st.was = !!want && !st.was; return st.was; };
  return function demo(m, run) {
    const c = cmd();
    st.t += 1;
    if (!m || !run || m.phase !== 'play') return c;
    const id = m.teams[0].ctrl;
    if (id < 0) return c;
    const me = pl(m, id);
    const b = m.ball;
    const live = run.stage === 'live' && run.since >= 2;
    const key = groundButtons(m);
    if (run.served !== st.served) { st.served = run.served; st.hold = 0; st.used = false; st.was = false; }
    switch (drillId) {
      case 'move': {
        // 빠르기가 오르면 반대로 꺾는다 (급회전). 지치면 걸음을 늦춰 체력을 채운다
        if (me.sprinting && me.speed > me.d.runSpeed * 1.02 && Math.sign(me.vx) === st.leg) st.hold += 1; else st.hold = 0;
        if (st.hold > 20 || me.x * st.leg > midX(12)) { st.leg = -st.leg; st.hold = 0; }
        c.mx = st.leg;
        c.sprint = !me.exhausted;
        break;
      }
      case 'pass': {
        if (!me.hasBall) {
          // 패스를 받는 쪽: 조종이 받는 선수로 넘어오므로 날아오는 공으로 달려간다 (길게 찬 공은 받는 사람 앞으로 떨어진다)
          st.hold = 0;
          if (live && b.mode === 'free') steer(c, me, b.x + b.vx * 0.25, b.z + b.vz * 0.25);
          break;
        }
        if (!live || st.used) break;
        // 짧게: 가장 가까운 동료에게 톡. 길게: 가장 먼 동료 쪽을 보고 로빙 한 번(누른 길이는 거리를 바꾸지 않는다 — PLAY3 2.1), 그다음은 스루
        const long = !unmet(run, 'short');
        let target = null; let best = long ? -1 : Infinity;
        for (const q of m.players) {
          if (q.team !== 0 || q.isGK || q.id === id) continue;
          const d = dist(q, me.x, me.z);
          if (long ? d > best : d < best) { best = d; target = q; }
        }
        if (!target) break;
        st.hold += 1;
        steer(c, me, target.x, target.z);
        const k = st.hold - 4;                             // 먼저 몸을 돌리고
        if (k <= 0) break;
        if (!long) { c.a = k <= 3; st.used = k > 3; break; }
        if (Math.floor(goal(run, 'long').n) % 2 === 1) { c.through = k <= 2; st.used = k > 2; break; }
        c.lob = k <= 3; st.used = k > 3;
        break;
      }
      case 'shot': case 'curve': {
        if (!live || st.used) break;
        // 막대가 금빛 구간 [pf, pt] 에 들면: 슛은 뗀다, 감아차기는 누른 채 C
        const gauge = me.state === 'charge' && me.sub === 'shot';
        const sweet = gauge && me.stateTick >= me.pf + 1;
        if (!gauge && !me.hasBall) break;
        if (drillId === 'shot') steer(c, me, fromLine(0), 0);
        c.b = !sweet || drillId === 'curve';
        c.c = sweet && drillId === 'curve';
        st.used = sweet;
        break;
      }
      case 'aerial': {
        // 공이 닿기 AERIAL_LEAD 틱 앞에서 한 번. 동료의 크로스면 화면의 금색 띠(hint.hdLo … hdHi)의 한가운데에서
        if (!live || st.used || b.mode !== 'free' || b.y <= AE.minBallY) break;
        const h = m.teams[0].hint;
        const eta = h.hd >= 0 ? h.hd : etaTicks(b, me.x, me.z);
        if (eta >= 0 && eta <= (h.hd >= 0 ? (h.hdLo + h.hdHi) / 2 : AERIAL_LEAD + 1)) { c.b = true; st.used = true; }
        break;
      }
      case 'combo': {
        if (!live) break;
        const v = pl(m, run.mem.victim);
        const d = dist(v, me.x, me.z);
        if (me.state === 'strike') {
          // 앞 타가 맞았으면 이어 칠 수 있는 때(cancelFrom)에 다음 타
          const a = me.act;
          steer(c, me, v.x, v.z);
          c[key.hit] = tap(a && a.hit && a.chain < CB.strikes.length && me.stateTick >= (a.cancelFrom || 0) - 3);
        } else if (d > CB.strikes[0].range * 0.9) { steer(c, me, v.x, v.z); st.was = false; }
        else { steer(c, me, v.x, v.z, 0.4); c[key.hit] = tap(v.state !== 'down' && v.state !== 'getup' && v.state !== 'launched'); }
        break;
      }
      case 'tackle': {
        if (!live) break;
        const v = pl(m, run.mem.victim);
        const d = steer(c, me, v.x, v.z);
        if (st.used) break;
        if (unmet(run, 'tackle')) {
          if (d < CB.slide.length + 1.1) { c[key.slide] = true; st.used = true; }
        } else {
          c.sprint = true;
          if (me.sprinting && me.speed >= CB.barge.minSpeed && d < CB.barge.aim.range - 0.2) { c[key.hit] = true; st.used = true; }
        }
        break;
      }
      case 'dodge': {
        // 덮치는 상대가 닿기 직전에 그쪽으로 피한다: 회피를 시작한 뒤 perfectDodge.windowStart … windowEnd 틱 사이에 맞았어야 할 공격이면 절묘한
        // 회피다 (멀어지는 쪽으로 구르면 그냥 빗나간다). 공이 있으면 스핀 무브, 없으면 구르기.
        for (const e of m.events) if (e.type === 'perfectDodge' && e.by === id) st.foe = e.against;
        let near = null; let eta = Infinity;
        for (const o of m.players) { if (o.team !== 1) continue; const k = threatTicks(o, me); if (k >= 0 && k < eta) { eta = k; near = o; } }
        // 창의 한가운데를 노리되, 못 해냈으면 다음 공격은 한두 틱 이르게 · 늦게 눌러 본다 (어림이 한쪽으로 치우쳐도 같은 실수를 되풀이하지 않게)
        const lead = (CB.perfectDodge.windowStart + CB.perfectDodge.windowEnd) / 2 + [0, 1, -1, 2, -2][(run.served - 1) % 5];
        if (near && run.since > run.mem.until && eta <= lead) { steer(c, me, near.x, near.z); c.c = tap(true); break; }
        if (run.since <= run.mem.until && st.foe >= 0 && !me.hasBall) {
          // 반격은 누구에게든 된다: 피한 상대가 멀어졌으면 가장 가까운 상대에게
          let tgt = pl(m, st.foe); let bd = dist(tgt, me.x, me.z);
          for (let k = 5; k < 10; k++) { const o = pl(m, k); const dk = dist(o, me.x, me.z); if (!o.isGK && o.state !== 'down' && o.state !== 'out' && dk < bd - 0.3) { tgt = o; bd = dk; } }
          const d = steer(c, me, tgt.x, tgt.z);
          // 회피가 끝나고 몸이 그쪽을 본 뒤에 때린다
          const off = Math.abs(Math.atan2(tgt.x - me.x, tgt.z - me.z) - me.yaw) % (2 * Math.PI);
          const free = me.state === 'idle' || me.state === 'move';
          c[key.hit] = tap(free && d < CB.strikes[0].range && Math.min(off, 2 * Math.PI - off) < CB.strikes[0].arc * 0.7);
        } else if (me.hasBall) {
          // 공을 지키고 서서 기다린다: 서 있는 상대에게 AI 가 가장 자주 덤빈다
        } else if (Math.hypot(b.x - me.x, b.z - me.z) > 1.5) steer(c, me, b.x, b.z, 0.6);
        break;
      }
      case 'special': {
        // 필살기가 나갈 때까지 S 를 눌렀다 뗐다 한다 (앞으로 밀며)
        if (!live || run.mem.used || me.state === 'special') break;
        const want = nextGoal(run);
        if ((want === 'spDefense') === me.hasBall) break;
        c.mx = want === 'spDefense' ? 0 : 1;
        c.s = tap(me.state !== 'charge');
        break;
      }
      case 'clash': {
        // 고리가 맞는 틱(prompt.ideal)에 S, 격돌이 되면 연타
        const pr = m.prompt;
        if (pr && pr.team === 0 && pr.pressed < 0) c.s = pr.ideal - m.simTick <= 1;
        else if (m.clash && m.clash.stage === 'struggle') c.s = tap(true);
        break;
      }
      case 'cross': {
        // 상자 쪽을 보고 로빙 한 번(크로스 구역에서는 크로스가 된다). 조종이 받는 동료로 넘어오면 고리의 금색 띠 한가운데에서 슛
        if (!live) break;
        if (me.hasBall) {
          if (st.used) break;
          st.hold += 1;
          steer(c, me, lineX(17), 0);
          c.lob = st.hold > 4 && st.hold <= 7; st.used = st.hold > 7;
          break;
        }
        const h = m.teams[0].hint;
        if (run.mem.pass && h.hd >= 0 && h.hd <= (h.hdLo + h.hdHi) / 2) c.b = tap(!st.head || st.head !== run.served);
        if (c.b) st.head = run.served;
        break;
      }
      case 'guard': {
        // 달려오는 상대의 앞을 지키고 서 있다가 닿을 거리에 들면 미끄러진다
        if (!live) break;
        const v = pl(m, run.mem.victim), d = dist(v, me.x, me.z);
        if (st.used) { if (me.state === 'idle' || me.state === 'move') { st.used = false; st.hold = 0; } else break; }
        steer(c, me, v.x + v.vx * 0.15, v.z + v.vz * 0.15, d < CB.slide.length + 1.1 ? 1 : 0.7);
        if (v.hasBall && d < CB.slide.length + 1.1 && (me.state === 'idle' || me.state === 'move')) { c[key.slide] = true; st.used = true; }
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
 * 과제별 기록 → { [drillId]: { done: bool, bestSec: number|null, clears: int, at: [동, 은, 금] 그 메달 이상을 마지막으로 딴 때(밀리초, 모르면 0) } }. 모르는 과제 열쇠는 버리고,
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
    out[d.id] = { done, bestSec: done ? best : null, clears: done ? Math.max(1, clears) : 0, at: [0, 1, 2].map((i) => (done && Array.isArray(x.at) && Number.isInteger(x.at[i]) && x.at[i] > 0 ? x.at[i] : 0)) };
  }
  return out;
}

/** 메달 0 없음 · 1 동(통과) · 2 은(제한 시간의 3분의 2 안) · 3 금(3분의 1 안). 시간이 없는 옛 통과는 동이다 (POLISH_SPEC 7.5) */
export function medalOf(id, rec) {
  if (!rec || !rec.done) return 0;
  const k = rec.bestSec === null ? 1 : rec.bestSec / getDrill(id).limitSec;
  return k <= 1 / 3 ? 3 : k <= 2 / 3 ? 2 : 1;
}

/** 기록 한 줄의 글자 (최고 기록이 없으면 통과 횟수만) — text.js 열쇠와 값 */
export function recordLine(rec) {
  if (!rec || !rec.done) return { key: 'practice.noRecord', vars: null };
  return rec.bestSec === null ? { key: 'practice.bestNoTime', vars: { n: rec.clears } } : { key: 'practice.best', vars: { s: rec.bestSec, n: rec.clears } };
}

/**
 * 끝난 과제를 기록한다 (통과했을 때만 고친다) → { record, newBest }.
 * herokick.practice = { v: 1, drills: { [drillId]: { done, bestSec, clears, at } } } — bestSec 은 통과까지 걸린 진행 시간(초, 소수 첫째 자리).
 * at 은 이번 통과의 메달까지 now 로 적는다: 이미 금인 과제도 다시 금으로 통과하면 금의 때가 바뀐다 (도전 모드의 새 저장은 만든 뒤에 딴 메달만 값을 받는다, TOP_SPEC 13.5)
 */
export function recordDrill(save, run, now = Date.now()) {
  const all = loadPracticeRecords(save);
  const cur = all[run.drill];
  if (!run || run.short || run.status !== 'passed') return { record: cur, newBest: false };
  const sec = Math.round((run.ticks / TPS) * 10) / 10;
  const newBest = cur.bestSec === null || sec < cur.bestSec;
  const got = medalOf(run.drill, { done: true, bestSec: sec });
  const record = { done: true, bestSec: newBest ? sec : cur.bestSec, clears: cur.clears + 1, at: cur.at.map((v, i) => (i < got ? now : v)) };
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
