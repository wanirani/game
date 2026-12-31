// src/sim/rules.js — 경기 규칙 (GDD 2장, ARCHITECTURE 4.1 · 20.2 · 20.7 · 20.8절, 7장 4 · 11단계).
//# allFunctionsCalledOnLoad
//
//   rulesPre(match)       7장 4단계: 단계 타이머와 전이, 킥오프 정렬, 시계 · 버저비터, 골든골 단계, 교착(드롭볼), 보호 구역.
//                         돌려준 값이 참이면 이 틱은 play 다 (5 · 6단계를 돈다).
//   rulesPost(match)      7장 11단계: 골 판정, 점유율, 기력의 자연 회복 · 역전 장치, 자동 전환, 버튼 안내.
//   updateHints(match)    4.2절의 Hint (정지로 끝나는 틱에도 부른다 — 20.8절)
//   phaseLength(match, phase)  화면 없는 실행이면 연출 단계 1틱
//   forcePhase(match, which)   debugScenario({type:'phase'})
//   finishMatch(match)    result 를 채운다

import { BALANCE } from '../data/index.js';
import { clamp, hyp2, hyp3 } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, modsOf } from './events.js';
import { applyFeel, resetTime, clearSlow } from './time.js';
import { abLabel } from './ability.js';
import { setState, addKi, addKiRaw, kickoffSpot, kickoffTaker, makePlayerCore, seatOut } from './players.js';
import { ballGive, ballFree, placeBall, inGoalMouth, goalOf } from './physics.js';
import { quietHazards } from './hazards.js';
import { dropHeldBall, resetSlowGaps } from './keeper.js';
import { clearAllInputs } from './input.js';
import { autoSwitch } from './switching.js';
import { hold } from './acthelp.js';
import { wantsBarge, crossArmable, crossArrive, passTargetId } from './actions.js';
import { dramaOf, goalStory } from './drama.js';

const M = BALANCE.match;
const KI = BALANCE.ki;
const IN = BALANCE.input;
const DL = BALANCE.combat.deliberate;

// ── 단계 ───────────────────────────────────────────────────────────────────────

/** FEEL F-26: 골 뒤 킥오프인가 — 골 단계에서 넘어온 킥오프는 정렬이 끝날 때(alignKickoff)까지 match.goal 을 들고 있다. */
function quickKickoff(match) {
  return match.goal !== null && match.goal !== undefined;
}

/** FEEL F-12: 이 골의 다시보기 창(틱). 옵션 replay 'off' · 화면 없는 경기는 0. */
export function goalReplayTicks(match) {
  return match.cfg.headless || match.cfg.options.replay === 'off' ? 0 : M.goal.replayTicks;
}

/**
 * 휘슬 직전의 골인가: 다음 킥오프는 곧바로 휘슬로 끝난다. 시간이 다 된 뒤의 골이거나,
 * 사람이 하는 경기에서 남은 시간이 lastTicks 보다 적은 골 (사람 없는 경기는 규칙 그대로 남은 시간을 뛴다 — 화면이 있든 없든 같은 값).
 */
function lastGoal(match) {
  if (match.period === 3 || (match.cfg.practice && match.cfg.practice.noClock) || !(match.clock.limit > 0)) return false;
  const watched = !match.cfg.headless && match.cfg.humans.length > 0;
  return match.clock.limit - match.clock.ticks <= (watched ? M.goal.lastTicks : 0);
}

/** 골 단계의 토막이 바뀌는 틱: [넣은 선수로, 다시 보기로]. */
const GOAL_CELEB_AT = M.goal.netCamTicks;
const GOAL_REPLAY_AT = M.goal.netCamTicks + M.goal.celebrateTicks;

/** 골 단계의 지금 토막에서 이 틱부터 건너뛸 수 있다 (input.js). */
export function goalSkipFrom(phaseTick) {
  if (phaseTick < GOAL_CELEB_AT) return M.goal.skipAfter;
  return phaseTick < GOAL_REPLAY_AT ? GOAL_CELEB_AT + M.goal.celebSkipAfter : GOAL_REPLAY_AT + M.goal.partSkipAfter;
}

export function phaseLength(match, phase) {
  const h = match.cfg.headless;
  switch (phase) {
    case 'intro': return M.intro.ticks;
    case 'kickoff': {
      const K = quickKickoff(match) ? M.kickoff.afterGoal : M.kickoff;
      // 시간이 다 된 뒤의 골: 정렬 · 휘슬을 기다리지 않고 두 틱 만에 종료 휘슬로 간다 (킥오프 대형을 보여 주고 바로 끝내지 않게)
      if (!h && quickKickoff(match) && lastGoal(match)) return 2;
      return (h ? 1 : K.setupTicks) + K.whistleTicks;
    }
    case 'goal': return h ? 1 : M.goal.netCamTicks + M.goal.celebrateTicks + goalReplayTicks(match);
    case 'halftime': return h ? 1 : M.halftime.cardTicks;
    case 'fulltime': return h ? 1 : M.fulltime.whistleTicks;
    default: return -1;
  }
}

function setupLength(match) {
  if (!match.cfg.headless && quickKickoff(match) && lastGoal(match)) return 1;
  return match.cfg.headless ? 1 : quickKickoff(match) ? M.kickoff.afterGoal.setupTicks : M.kickoff.setupTicks;
}

function enterPhase(match, phase) {
  const prev = match.phase;
  match.phase = phase;
  match.phaseTick = 0;
  match.phaseLen = phaseLength(match, phase);
  emit(match, 'phase', { phase, prev, period: match.period });
}

function endAllEnts(match, doneSpecial) {
  for (let i_ = 0, l_ = match.ents; i_ < l_.length; i_++) { const e = l_[i_];
    const reason = doneSpecial && e.specialId === doneSpecial ? 'done' : 'cancel';
    emit(match, 'entEnd', { ent: e.id, entType: e.type, reason, x: e.x, y: e.y, z: e.z });
  }
  match.ents = [];
}

/** play 를 떠나는 틱: 공을 조용히 놓고, 필살기를 끊고, 선수들을 emote 로 (5.3절 · 20.3 ③ · 20.7 · 20.8절). */
function leavePlay(match, scorerTeam, doneSpecial) {
  const b = match.ball;
  match.clock.last = -1;                                // 골이 났거나 반이 끝났다: 마지막 공격은 끝 (POLISH_SPEC 3.1)
  const sp = modsOf(match).specials;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'special' || (p.state === 'charge' && p.sub === 'special')) sp.interruptSpecial(match, p, 'phase');
  }
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; if (p.state === 'gkHold') dropHeldBall(match, p); }
  if (b.mode === 'owned' || b.mode === 'held') ballFree(match, { x: b.x, y: b.y, z: b.z, vx: b.vx * 0.3, vy: 0, vz: b.vz * 0.3 }, -1);
  clearSlow(match, 'launch'); clearSlow(match, 'prompt'); clearSlow(match, 'dodge');
  endAllEnts(match, doneSpecial);
  match.protect = null;
  const cos = match.rng.cos;
  const cheer = scorerTeam === 0 || scorerTeam === 1 ? 1 + Math.floor(rand(cos) * 4) : 0;
  const sad = cheer ? 1 + Math.floor(rand(cos) * 3) : 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'out') continue;
    let sub = 'wait';
    if (cheer) sub = p.team === scorerTeam ? `celebrate${cheer}` : `defeat${sad}`;
    const lead = match.goal ? match.goal.scorer === p.id : p.isCaptain;
    setState(match, p, 'emote', { sub, act: { lead } });
    hold(match, p);      // 가려던 빠르기를 비운다: 남겨 두면 축하하는 내내 마지막 방향으로 달려 화면을 뚫고 지나갔다 (E8)
    p.scripted = false;
  }
  clearAllInputs(match);
}

/** 풀타임: 이긴 팀 victory · 진 팀 lose · 비기면 wait. */
function enterFulltime(match) {
  enterPhase(match, 'fulltime');
  const winner = scoreWinner(match);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'out') continue;
    const sub = winner < 0 ? 'wait' : p.team === winner ? 'victory' : 'lose';
    setState(match, p, 'emote', { sub, act: { lead: p.isCaptain } });
  }
}

function enterKickoff(match) {
  enterPhase(match, 'kickoff');
  match.core.setupDone = false;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'out') continue;
    setState(match, p, 'idle');
    p.scripted = true;
  }
}

/** 정렬이 끝나는 틱 (4.1절): 선수 · 공 · 시간 · 개체를 맞춰 놓는다. */
function alignKickoff(match) {
  const core = match.core;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    const pl = core.pl[p.id];
    const outZ = pl.outZ;
    Object.assign(pl, makePlayerCore(core.ab));
    if (p.state === 'out') { pl.outZ = outZ; continue; }
    const s = kickoffSpot(match, p);
    setState(match, p, 'idle');
    p.x = s.x; p.z = s.z; p.y = 0; p.yaw = s.yaw;
    p.vx = 0; p.vy = 0; p.vz = 0; p.speed = 0; p.grounded = true;
    p.px = p.x; p.py = 0; p.pz = p.z; p.pyaw = p.yaw; p.tp = true;
    pl.tyaw = p.yaw;
    p.stamina = BALANCE.player.stamina.max; p.staminaDelay = 0; p.exhausted = false;
    p.poise = p.d.poiseMax; p.poiseDelay = 0;
    p.hitStop = 0; p.invuln = 0; p.inv = false;
    p.chain = 0; p.chainExpire = 0; p.combo = 0; p.comboTarget = -1; p.comboExpire = 0; p.juggle = 0;
    p.counter = 0; p.burst = 0; p.cdDodge = 0; p.cdSpin = 0; p.reacq = 0; p.cutback = 0;
    p.moveX = 0; p.moveZ = 0; p.sprinting = false; p.stride = 0;
    p.lastHitBy = -1; p.lastHitTick = -1;
    p.scripted = true;
  }
  clearAllInputs(match);
  placeBall(match);
  resetTime(match);
  resetSlowGaps(match);
  endAllEnts(match, null);
  quietHazards(match);
  core.assist = { from: -1, team: -1, at: -1 };
  core.jostleCd = 0;
  core.ventHit = { mask: 0, ball: false };
  core.gkReq = [null, null];
  core.dbgHits = [];
  core.setupDone = true;
  if (quickKickoff(match) && lastGoal(match)) match.clock.ticks = Math.max(match.clock.ticks, match.clock.limit);      // 남은 몇십 틱은 버리고 곧바로 휘슬로 간다
  match.goal = null;
  emit(match, 'whistle', { kind: 'kickoff' });
}

function startPlay(match) {
  enterPhase(match, 'play');
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; p.scripted = false; }
  const taker = match.players[kickoffTaker(match)];
  ballGive(match, taker, 'kickoff');
  match.protect = { team: 1 - match.kickoffTeam, t: M.kickoff.protectTicks, taker: taker.id };
  match.clock.running = !(match.cfg.practice && match.cfg.practice.noClock);
  match.core.lastSec = -1;
  emit(match, 'kickoff', { team: match.kickoffTeam, period: match.period });
}

/** 정렬 동안 scripted 선수를 제자리로 뛰게 한다 (7단계가 움직인다). */
function steerScripted(match) {
  const quick = quickKickoff(match);
  const left = Math.max(1, setupLength(match) - match.phaseTick) / BALANCE.tickRate; // 남은 정렬 시간(초)
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (!p.scripted || p.state === 'out') continue;
    const pl = match.core.pl[p.id];
    const s = kickoffSpot(match, p);
    const dx = s.x - p.x; const dz = s.z - p.z;
    const d = hyp2(dx, dz);
    let sp = Math.min(p.d.runSpeed, d * 4);
    if (quick) sp = Math.max(sp, Math.min(M.kickoff.afterGoal.glideMax, d / left)); // F-26: 남은 정렬 시간 안에 자리로 미끄러지듯
    pl.tvx = d > 1e-3 ? (dx / d) * sp : 0; pl.tvz = d > 1e-3 ? (dz / d) * sp : 0;
    pl.tyaw = d > 0.3 ? Math.atan2(dx, dz) : s.yaw;
    pl.turn = BALANCE.player.turn.run; pl.alongYaw = false;
    if (p.state === 'idle' && d > 0.3) setState(match, p, 'move');
    else if (p.state === 'move' && d <= 0.3) setState(match, p, 'idle');
  }
}

function periodEnd(match) {
  const opt = match.cfg.options;
  match.clock.running = false;
  if (match.period === 1) {
    emit(match, 'whistle', { kind: 'half' });
    leavePlay(match, -1, null);
    enterPhase(match, 'halftime');
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; addKiRaw(match, p, KI.halftimeBonus, 'halftime'); }
    return;
  }
  if (match.period === 2 && match.score[0] === match.score[1] && opt.golden) {
    emit(match, 'whistle', { kind: 'full' });
    leavePlay(match, -1, null);
    match.period = 3;
    match.clock.ticks = 0; match.clock.limit = 0; clearBuzzer(match);
    match.kickoffTeam = 0;
    match.golden.ticks = 0; match.golden.stage = 0;
    emit(match, 'golden', { stage: 0 });
    enterKickoff(match);
    return;
  }
  emit(match, 'whistle', { kind: 'full' });
  leavePlay(match, -1, null);
  enterFulltime(match);
}

/** BALANCE.match.mvp 의 가중합. */
export function mvpScore(rec) {
  const W = M.mvp;
  return rec.goals * W.goal + rec.assists * W.assist + rec.steals * W.steal + rec.knockdowns * W.knockdown
    + rec.saves * W.save + rec.perfectDodges * W.perfectDodge + rec.clashWins * W.clashWin;
}

/** 그 경기의 최우수 선수: 이긴 팀에서 점수가 가장 높은 선수 (E12). 비겼으면 두 팀에서 고른다.
 *  가산점으로는 모자란다: 슛을 많이 맞은 진 팀의 골키퍼가 세이브만으로 17점 안팎을 얻는다. */
export function pickMvp(match, winner) {
  let best = -1; let bestScore = -Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (winner >= 0 && p.team !== winner) continue;
    const s = mvpScore(p.rec);
    if (s > bestScore + 1e-9) { best = p.id; bestScore = s; }
  }
  return best;
}

/** 점수로 이긴 팀. 골든골 판정(2.3 마지막 단계)으로 끝났으면 판정 결과. */
function scoreWinner(match) {
  const s = match.score;
  if (s[0] !== s[1]) return s[0] > s[1] ? 0 : 1;
  return match.golden.judged ? match.golden.winner : -1;
}

/** 골든골 판정: 유효 슈팅 → 슈팅 → 점유 틱 → 시뮬 난수. */
function judgeWinner(match) {
  const a = match.teams[0].stats; const b = match.teams[1].stats;
  for (const k of ['onTarget', 'shots', 'possessionTicks']) {
    if (a[k] !== b[k]) return a[k] > b[k] ? 0 : 1;
  }
  return rand(match.rng.sim) < 0.5 ? 0 : 1;
}

export function finishMatch(match) {
  const s = match.score;
  const winner = scoreWinner(match);
  const judged = !!match.golden.judged;
  const mvp = pickMvp(match, winner);
  match.result = { winner, score: [s[0], s[1]], golden: match.period === 3, judged, mvp, ticks: match.tick };
  enterPhase(match, 'ended');
  emit(match, 'matchEnd', { winner, score: [s[0], s[1]], golden: match.period === 3, judged, mvp });
}

function afterPhase(match) {
  switch (match.phase) {
    case 'intro': enterKickoff(match); break;
    case 'goal':
      if (match.period === 3) enterFulltime(match);
      else enterKickoff(match);
      break;
    case 'halftime':
      match.period = 2;
      if (match.core.lateRow) match.core.diffRow = match.core.lateRow;      // 섞은 세기가 후반에 바뀌는 상대 (docs/TOP_SPEC.md 6.1)
      match.clock.ticks = 0; clearBuzzer(match);
      match.kickoffTeam = 1;
      enterKickoff(match);
      break;
    case 'fulltime': finishMatch(match); break;
    default: break;
  }
}

// ── 시계 · 골든골 · 교착 · 보호 구역 ────────────────────────────────────────────

/** 새 반: 연장한 틱과 마지막 공격의 기록을 비운다. */
function clearBuzzer(match) { const c = match.clock; c.buzzer = 0; c.last = -1; c.lastUsed = false; c.buzzed = false; }

function liveBall(match) {
  return !!(match.ball.shot || match.ball.sp);
}

function tickClock(match) {
  const c = match.clock;
  const core = match.core;
  if (!c.running) return false;
  c.ticks += match.time.scale;
  if (match.period === 3) return false;
  const left = c.limit - c.ticks;
  const sec = Math.max(0, Math.ceil(left / 60));
  if (sec !== core.lastSec) {
    if (sec > 0 && sec <= 10) emit(match, 'clock', { kind: 'count', secondsLeft: sec });
    if (sec === 0 && core.lastSec !== 0) emit(match, 'clock', { kind: 'zero', secondsLeft: 0 });
    core.lastSec = sec;
  }
  if (left > 0) return false;
  if (c.buzzer < M.buzzer.maxExtendTicks) {
    if (liveBall(match)) {
      if (c.buzzer === 0 || (c.lastUsed && !c.buzzed)) { emit(match, 'clock', { kind: 'buzzer', secondsLeft: 0 }); c.buzzed = true; }        // 마지막 공격에서 나간 슛에도 한 번
      if (c.buzzer === 0) c.buzzer = 1;
      else if (!match.ball.sp) c.buzzer += 1;           // 필살 슛은 저절로 끝나므로 천천히 보여 주는 틱을 연장 시간에서 빼지 않는다
      return false;
    }
    if (lastAttack(match, c)) { c.buzzer += 1; return false; }
  }
  c.last = -1;
  return true;
}

/**
 * 마지막 공격 (POLISH_SPEC 3.1): 0:00 이 된 틱에 상대 골문 쪽 3분의 1 에서 공을 가진(또는 그 안으로 패스를 보낸) 팀의 공격이 끝날 때까지 반을 잇는다. 반마다 한 번.
 * 참 = 이 틱도 잇는다. 슛이 나가면 위의 liveBall 이 이어받고, 그 슛이 끝나면 반도 끝난다. 틱은 슛까지 합쳐 c.buzzer 하나로 센다.
 */
function lastAttack(match, c) {
  const L = dramaOf(match, 'last');
  if (!L) return false;
  if (c.last >= 0) return !c.buzzed && attackLives(match, c.last, L);
  if (c.lastUsed || c.buzzer > 0 || Math.abs(match.score[0] - match.score[1]) > L.maxDiff) return false;
  const b = match.ball;
  const t = (b.mode === 'owned' || b.mode === 'held') && b.owner >= 0 ? match.players[b.owner].team : b.pass && b.pass.from >= 0 ? match.players[b.pass.from].team : -1;
  if (t < 0 || !attackLives(match, t, L)) return false;
  c.last = t; c.lastUsed = true;
  emit(match, 'clock', { kind: 'last', team: t, secondsLeft: 0 });
  return true;
}

/** 슛의 막대나 필살 슛의 단추를 누르고 있거나, 발이 공에 닿기 전 (필살 슛의 몸짓부터는 ball.sp 가 있으니 liveBall 이 맡는다) */
function shotBegun(p) {
  if (p.state === 'charge') return p.sub === 'shot' || p.sub === 'special';
  return p.state === 'kick' && p.sub === 'shot';
}

/** t 팀의 공격이 살아 있는가: 그 팀이 3분의 1 안에서 공을 몰거나, 차려던 슛을 차는 중이거나, 패스가 그 안으로 가거나, 그 안에 임자 없는 공이 있다. 상대가 공을 가지면 끝이다. */
function attackLives(match, t, L) {
  const b = match.ball, dir = match.teams[t].dir;
  const line = BALANCE.field.halfLength * (1 - 2 * L.third);        // 팀에서 본 x (상대 골문 쪽이 +)
  if ((b.mode === 'owned' || b.mode === 'held') && b.owner >= 0) {
    const p = match.players[b.owner];
    if (p.team !== t || p.isGK) return false;
    const shot = shotBegun(p);
    if (match.clock.buzzer >= M.buzzer.maxExtendTicks - M.buzzer.shotRoom) {        // 남은 틱은 날아가는 공의 것: 채우던 막대는 지금 나가고, 몰고만 있었으면 여기서 끝난다 (골이 된 슛은 찬 뒤 많아야 32틱, 94골)
      if (!shot) return false;
      const pl = match.core.pl[p.id], n = Math.max(1, Math.round(p.stateTick));
      if (p.state === 'charge') { if (p.sub === 'shot') pl.relB = n; else pl.relS = n; }
    }
    return b.x * dir > line || (b.x * dir > 0 && shot);      // 상대 진영에서 이미 시작한 슛은 끊지 않는다
  }
  const q = b.pass;
  if (q && q.from >= 0 && match.players[q.from].team === t) {
    const x = q.tx !== undefined ? q.tx : q.to >= 0 ? match.players[q.to].x : b.x + b.vx * 0.8;
    return x * dir > line;
  }
  return match.clock.last === t && b.x * dir > line;
}

function tickGolden(match) {
  if (match.period !== 3) return;
  const g = match.golden;
  g.ticks += 1;
  const G = M.golden;
  if (match.ball.sp) return;                            // 날아가는 필살 슛 앞에서 단계를 바꾸지 않는다 (골키퍼가 사라지거나 기력이 차는 것은 결과가 난 뒤에)
  if (g.stage < 1 && g.ticks >= G.fillKiAtTicks) {
    g.stage = 1;
    emit(match, 'golden', { stage: 1 });
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; if (p.ki < KI.max) addKiRaw(match, p, KI.max - p.ki, 'golden'); }
  }
  if (g.stage < 2 && g.ticks >= G.weakenGkAtTicks) { g.stage = 2; emit(match, 'golden', { stage: 2 }); }
  if (g.stage < 3 && g.ticks >= G.noGkAtTicks) {
    g.stage = 3;
    emit(match, 'golden', { stage: 3 });
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
      if (!p.isGK) continue;
      if (p.state === 'special' || (p.state === 'charge' && p.sub === 'special')) modsOf(match).specials.interruptSpecial(match, p, 'golden');
      dropHeldBall(match, p);
      setState(match, p, 'out');
      seatOut(match, p);
    }
  }
  // 마지막 단계: 날아가는 슛·필살기가 없을 때 판정으로 끝낸다(무한 연장 방지).
  if (g.stage < 4 && g.ticks >= G.judgeAtTicks && !liveBall(match)
      && !match.players.some((p) => p.state === 'special')) {
    g.stage = 4;
    g.judged = true;
    g.winner = judgeWinner(match);
    emit(match, 'golden', { stage: 4 });
    match.clock.running = false;
    emit(match, 'whistle', { kind: 'full' });
    leavePlay(match, -1, null);
    enterFulltime(match);
  }
}

function tickStall(match) {
  const b = match.ball;
  if (b.mode === 'owned' || b.mode === 'held' || b.mode === 'special') { b.noTouch = 0; return; }
  b.noTouch += match.time.scale;
  if (b.noTouch < M.stall.noTouchTicks) return;
  const y = M.stall.dropBallHeight;
  ballFree(match, { x: 0, y, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }, -1);
  b.px = 0; b.py = y; b.pz = 0; b.tp = true;
  b.noTouch = 0; b.shot = null; b.pass = null;
  emit(match, 'whistle', { kind: 'drop' });
  emit(match, 'dropBall', { x: 0, y, z: 0 });
}

function tickProtect(match) {
  const pr = match.protect;
  if (!pr) return;
  pr.t = Math.max(0, pr.t - match.time.scale);
  const b = match.ball;
  const taker = match.players[pr.taker];
  if (pr.t <= 0 || b.mode !== 'owned' || b.owner !== pr.taker || hyp2(taker.x, taker.z) > M.kickoff.protectRadius) match.protect = null;
}

/** 7장 4단계. 참이면 이 틱은 play. */
export function rulesPre(match) {
  if (match.phase === 'kickoff' && !match.core.setupDone) {
    if (match.phaseTick >= setupLength(match)) alignKickoff(match);
    else steerScripted(match);
  }
  // 골 단계의 건너뛰기(input.js 가 phaseLen 을 지금 틱으로 줄임)는 다음 토막으로만 간다: 그물 → 넣은 선수 → 다시 보기(있으면) → 킥오프
  if (match.phase === 'goal' && match.goal && !match.cfg.headless && match.phaseLen >= 0 && match.phaseTick >= match.phaseLen) {
    const next = match.phaseTick < GOAL_CELEB_AT ? GOAL_CELEB_AT : match.phaseTick < GOAL_REPLAY_AT && match.goal.replayTicks > 0 ? GOAL_REPLAY_AT : -1;
    if (next >= 0) { match.phaseTick = next; match.phaseLen = phaseLength(match, 'goal'); }
  }
  if (match.phase !== 'play' && match.phaseLen >= 0 && match.phaseTick >= match.phaseLen) {
    if (match.phase === 'kickoff') startPlay(match);
    else afterPhase(match);
  }
  if (match.phase !== 'play') return false;
  match.core.playTick += 1;
  tickProtect(match);
  tickGolden(match);
  if (match.phase !== 'play') return false;
  tickStall(match);
  if (tickClock(match)) { periodEnd(match); return false; }
  return true;
}

// ── 11단계 ─────────────────────────────────────────────────────────────────────

function scoreGoal(match) {
  const b = match.ball;
  const defending = goalOf(b.x);
  const team = 1 - defending;
  const own = b.lastTouchTeam === defending;
  const scorer = b.lastTouch;
  const core = match.core;
  const special = b.mode === 'special' && b.sp ? b.sp.id : null;
  let assist = -1;
  const A = core.assist;
  if (!own && A.team === team && A.from >= 0 && A.from !== scorer && core.playTick - A.at <= M.assistWindowTicks) assist = A.from;
  match.score[team] += 1;
  const T = match.teams[team];
  T.stats.goals += 1;
  // 골이 된 슛은 찰 때의 예측과 상관없이 유효 슛이다 (감아차기 · 굴절로 들어간 슛). 필살 슛은 쏠 때 이미 셌다(specials/shot.js).
  // 슛 기록 없이 들어간 골(몸에 맞고 · 밀어 넣기 · 느려져 슛 기록이 지워진 공)도 슛 하나 · 유효 슛 하나로 센다 — 늘 유효 슛 ≥ 골
  if (!own && b.shot && b.shot.team === team) {
    if (!b.shot.onTarget) { b.shot.onTarget = true; T.stats.onTarget += 1; }
  } else if (!own && !special) {
    T.stats.shots += 1; T.stats.onTarget += 1;
    if (scorer >= 0) match.players[scorer].rec.shots += 1;
  }
  if (!own && scorer >= 0) { const sp = match.players[scorer]; sp.rec.goals += 1; addKi(match, sp, KI.gain.goal, 'goal'); }
  if (assist >= 0) { const ap = match.players[assist]; ap.rec.assists += 1; addKi(match, ap, KI.gain.assist, 'assist'); }
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; if (p.team === defending) addKi(match, p, KI.concede, 'concede'); }
  applyFeel(match, 'goal', { ball: true });
  const mine = !own && !special && core.kickBy === scorer;
  const how = b.shot && b.shot.by === scorer ? b.shot.kind : 'normal';
  core.goals.push({
    team, by: own ? -1 : scorer, assist, own,
    kind: special ? 'special' : own ? 'normal' : how === 'header' || how === 'diving' ? 'header' : how !== 'normal' ? 'volley' : mine && core.kickOne ? 'onetouch' : 'normal',
    foot: mine ? core.kickFoot : null, half: match.period, sec: Math.floor(match.clock.ticks / 60), tick: match.simTick,
  });
  if (special && !own && scorer >= 0) core.spWins[scorer] += 1;
  const speed = hyp3(b.vx, b.vy, b.vz);
  const replayTicks = goalReplayTicks(match); // FEEL F-12: netCam + celebrate 뒤 다시보기 창 (replay 'off' · headless 는 0)
  match.goal = { team, scorer, assist, own, special, tick: match.simTick, x: b.x, y: b.y, z: b.z, replayTicks };
  emit(match, 'goal', {
    team, scorer, assist, own, special, score: [match.score[0], match.score[1]], golden: match.period === 3, period: match.period,
    x: b.x, y: b.y, z: b.z, speed, cls: 'goal', replayTicks, ...goalStory(match, match.goal),
  });
  emit(match, 'whistle', { kind: 'goal' });
  match.kickoffTeam = defending;
  match.clock.running = false;
  leavePlay(match, team, special);
  enterPhase(match, 'goal');
}

function switchCooldowns(match) {
  for (let i_ = 0, l_ = match.teams; i_ < l_.length; i_++) { const T = l_[i_];
    if (T.switchCd > 0) T.switchCd = Math.max(0, T.switchCd - 1);
    if (T.autoSwitchCd > 0) T.autoSwitchCd = Math.max(0, T.autoSwitchCd - 1);
  }
}

function passiveKi(match) {
  const dt = match.time.scale / 60;
  if (dt <= 0) return;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (p.state === 'out') continue;
    addKi(match, p, KI.passivePerSec * dt, 'passive');
    if (match.score[1 - p.team] - match.score[p.team] >= 3) addKi(match, p, KI.comeback.tricklePerSecAt3 * dt, 'comeback');
  }
}

/**
 * 7장 11단계.
 * 계약과 다름: 7장 11단계는 여기서 "타이밍 버튼의 생성"도 한다고 적지만, 8.6절은 match.prompt 와 gkPrompt 사건의 주인을
 * sim-specials 로 둔다. 그래서 일반 슛 "!"(GDD 9.9)도 sim-specials 가 updateSpecials 에서 keeper.shotOnGoal 로 읽어 만들고,
 * 여기서는 만들지 않는다 (버튼 안내 hint.s = 'gkSave' 만 updateHints 가 낸다).
 */
export function rulesPost(match) {
  if (match.phase === 'play') {
    const b = match.ball;
    if ((b.mode === 'free' || b.mode === 'special') && inGoalMouth(b) && !(match.cfg.practice && match.cfg.practice.noGoal)) scoreGoal(match);      // noGoal 훈련장: 골 단계를 열지 않는다. 공은 골망에 남는다
  }
  if (match.phase === 'play') {
    for (let i_ = 0, l_ = match.teams; i_ < l_.length; i_++) { const T = l_[i_]; if (T.lastHadBall) T.stats.possessionTicks += 1; }
    passiveKi(match);
    switchCooldowns(match);
    autoSwitch(match);
  }
  updateHints(match);
}

// ── 버튼 안내 ───────────────────────────────────────────────────────────────────

const S_OF_KIND = { shot: 'spShot', dribble: 'spDribble', defense: 'spDefense', ultimate: 'spShot', save: 'gkSave' };

/**
 * 사람 팀 hint 의 처음 값 (hintFor 가 틱마다 여기서 다시 시작한다). PLAY3 4.2 의 칸:
 *   passTo  지금 스틱으로 S 를 누르면 갈 동료 id (−1 없음)          rv · rvX · rvZ  받기 도움이 이끄는 중(0 · 1)과 만날 자리
 *   tk · tkBy  태클 거리 0 없음 · 1 4.2 m 안 · 2 지금 닿음, 'slide' | 'strike' | 'barge' | null
 *   dOk · dCost · dWhy · dDist  필살 수비를 지금 쓸 수 있음 · 비용(specials/cost.js 의 costOf) · 못 쓰는 까닭(없으면 null) ·
 *                              공 가진 상대까지의 거리(필살 슛이 나는 동안 방벽 · 끌어당김은 공까지, −1 없음)
 *   hd · hdLo · hdHi  헤딩까지 남은 틱(−1 없음)과 완벽 구간. 화면은 기력을 직접 비교하지 않고 이 칸만 읽는다
 */
function clearHint(hint) {
  if (hint.ab) hint.ab = null;
  hint.a = 'none'; hint.b = 'none'; hint.c = 'none'; hint.s = 'none'; hint.ult = false; hint.sw = false; hint.sId = null;
  hint.passTo = -1; hint.rv = 0; hint.rvX = 0; hint.rvZ = 0;
  hint.tk = 0; hint.tkBy = null;
  hint.dOk = false; hint.dCost = KI.cost.defenseSpecial; hint.dWhy = null; hint.dDist = -1;
  hint.hd = -1; hint.hdLo = 0; hint.hdHi = 0;
  return hint;
}

/** 패스를 누르면 갈 동료 (hint.passTo): 계산이 무거워 HINT_EVERY 틱에 한 번만 새로 고른다. */
const HINT_EVERY = 2;
function passToOf(match, p) {
  const pl = match.core.pl[p.id];
  const n = match.simTick;
  if (pl.ptAt === undefined || n < pl.ptAt || n - pl.ptAt >= HINT_EVERY) { pl.ptAt = n; pl.ptId = passTargetId(match, p); }
  return pl.ptId;
}

/** 태클 거리 (hint.tk · tkBy): 공 가진 상대가 near 안이면 1, 지금 누르면 닿는 거리면 2. tkBy = 권하는 단추 — 가까우면 발 뻗기(달리는 중이면 어깨), 멀면 슬라이딩. */
function tackleHint(match, p, hint) {
  const b = match.ball;
  if (b.mode !== 'owned' || b.owner < 0) return;
  const c = match.players[b.owner];
  if (c.team === p.team || c.state === 'out' || c.state === 'gkHold') return;
  const d = hyp2(c.x - p.x, c.z - p.z);
  const R = DL.reach;
  if (d > R.near) return;
  const run = wantsBarge(p);
  const canSlide = !(match.core.pl[p.id].slideLock > 0);
  hint.tkBy = d <= (run ? R.barge : R.strike) || !canSlide ? (run ? 'barge' : 'strike') : 'slide';
  hint.tk = d <= R[hint.tkBy] && !c.inv && (p.state === 'idle' || p.state === 'move') ? 2 : 1;      // 일어난 직후의 무적은 눌러도 헛친다: '지금' 을 켜지 않는다
}

/** 회피 단추의 이름표 (SHOP_SPEC 4.4): 기술이 맞는 자리면 hint.c = 'ab', hint.ab = 기술 id */
function labelHint(match, p, hint) {
  const id = abLabel(match, p);
  if (id) { hint.c = 'ab'; hint.ab = id; }
}

function hintFor(match, team, T, hint) {
  clearHint(hint);
  const c = match.cine;
  if (c) {
    const cl = match.clash;
    if (cl && cl.stage === 'struggle') {
      if (match.players[cl.shooter].team === team) hint.a = 'mash';
      if (match.players[cl.gk].team === team) hint.s = 'mash';
    }
    return;
  }
  if (match.phase !== 'play' || T.ctrl < 0) return;
  const p = match.players[T.ctrl];
  const gk = match.players[team * 5];
  hint.sw = T.switchCd <= 0;
  if (match.prompt && match.prompt.team === team && match.prompt.pressed === -1) hint.s = 'gkSave';
  if (gk.state === 'gkHold') { hint.a = 'gkThrow'; hint.b = 'gkPunt'; return; }
  if (p.isGK && match.core.mineGK === true && !p.hasBall) { hint.a = 'gkOut'; if (match.ball.mode !== 'special') hint.b = 'gkDive'; return; }          // 골키퍼를 쥐고 있다 (GROW_SPEC 5.10)
  if (p.state === 'down' || (p.state === 'stun' && p.sub === 'freeze')) { hint.a = 'mash'; hint.s = 'mash'; return; }
  if (p.state === 'launched') { hint.c = 'tech'; return; }
  const sp = modsOf(match).specials;
  if (p.hasBall) { hint.a = 'pass'; hint.b = 'shoot'; hint.c = 'spin'; hint.passTo = passToOf(match, p); if (match.core.ab) labelHint(match, p, hint); }
  else {
    const pl = match.core.pl[p.id];
    if (pl.rvT === match.simTick) { hint.rv = 1; hint.rvX = pl.rvTX; hint.rvZ = pl.rvTZ; }
    tackleHint(match, p, hint);
    const b = match.ball;
    const mine = b.lastTouch === p.id;                // 방금 내가 찬 공은 다시 머리에 대라고 권하지 않는다 (E13)
    const near = !mine && b.mode === 'free' && !b.grounded && b.y > BALANCE.aerial.minBallY && hyp2(b.x - p.x, b.z - p.z) < BALANCE.aerial.reach * 2;
    if (near) { hint.a = 'headerPass'; hint.b = b.y > BALANCE.aerial.header.yMin ? 'header' : 'volley'; }
    else if (crossArmable(match, p)) { hint.a = 'headerPass'; hint.b = 'header'; }   // 동료 크로스가 오는 중: J · K 가 준비(헤딩 패스 · 헤딩 슛)
    else { hint.a = wantsBarge(p) ? 'barge' : 'strike'; hint.b = 'tackle'; }
    if (hint.a === 'headerPass') match.core.pl[p.id].aerSeen = match.simTick;
    hint.hd = crossArrive(match, p);                 // 동료의 크로스가 머리에 닿기까지 (PLAY3 2.5)
    if (hint.hd >= 0) { hint.hdLo = BALANCE.aerial.human.perfect[0]; hint.hdHi = BALANCE.aerial.human.perfect[1]; }
    hint.c = 'dodge';
  }
  if (hint.s === 'none') {
    const kind = sp.specialKindFor(match, p, false);
    if (kind) {
      const can = sp.canUseSpecial(match, p, kind);
      if (kind === 'defense' && can.id) { hint.dOk = can.ok; hint.dCost = can.cost; hint.dWhy = can.ok ? null : can.reason; hint.dDist = can.dist; }
      if (can.ok) { hint.s = S_OF_KIND[kind] || 'none'; hint.sId = can.id; }
    }
  }
  const uk = sp.specialKindFor(match, p, true);
  if (uk === 'ultimate') hint.ult = !!sp.canUseSpecial(match, p, 'ultimate').ok;
}

export function updateHints(match) {
  for (let team = 0; team < 2; team++) {
    const T = match.teams[team];
    if (T.human < 0) { T.hint = null; continue; }
    if (!T.hint) { T.hint = clearHint({}); if (match.core.ab) T.hint.ab = null; }
    hintFor(match, team, T, T.hint);
  }
}

// ── 디버그 ─────────────────────────────────────────────────────────────────────

/** debugScenario({type:'phase', phase}) : 'halftime' | 'fulltime' | 'golden'. */
export function forcePhase(match, which) {
  if (match.phase === 'ended') return false;
  if (match.phase === 'play') { emit(match, 'whistle', { kind: which === 'halftime' ? 'half' : 'full' }); leavePlay(match, -1, null); }
  if (which === 'halftime') {
    match.period = 1;
    enterPhase(match, 'halftime');
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; addKiRaw(match, p, KI.halftimeBonus, 'halftime'); }
    return true;
  }
  if (which === 'fulltime') { enterFulltime(match); return true; }
  if (which === 'golden') {
    match.period = 3;
    match.clock.ticks = 0; match.clock.limit = 0; clearBuzzer(match);
    match.kickoffTeam = 0;
    match.golden.ticks = 0; match.golden.stage = 0;
    emit(match, 'golden', { stage: 0 });
    enterKickoff(match);
    return true;
  }
  return false;
}

/** debugScenario({type:'clock'}) */
export function setSecondsLeft(match, secondsLeft) {
  if (match.period === 3) return false;
  match.clock.ticks = clamp(match.clock.limit - secondsLeft * 60, 0, match.clock.limit);
  match.core.lastSec = -1;
  return true;
}

