// src/sim/debug.js — 세계 해시 · 디버그 시나리오 · 불변식 (ARCHITECTURE 8.3 · 8.7 · 16.6절).
//# allFunctionsCalledOnLoad
//
//   worldHash(match)             8.3절 4번의 "세계"만 해시한다 (score · 선수 · 공 · rng.sim · rng.ai)
//   stateHash(match)             hashMatch 의 재료 (8.3절 6번) — match.js 가 쓴다
//   debugScenario(match, sc)     8.7절의 표. 검사하고 match.core.dbg 에 줄을 세운다 → 다음 step 의 0단계에서 applyDebug
//   applyDebug(match)            step 0단계. 선수 · 공을 옮기는 장면은 play 가 될 때까지 기다린다
//   checkInvariants(match)       cfg.debug 의 틱마다 검사 (NaN · 경계 · 소유). 위반 문자열의 배열

import { BALANCE, getSpecial } from '../data/index.js';
import { hashSeed } from '../core/rng.js';
import { clamp, hyp2 } from '../core/math.js';
import { setState, knockdown, allowedTransition } from './players.js';
import { ballGive, ballFree, ballRadius } from './physics.js';
import { buildDebugHit } from './combat.js';
import { forceShot } from './actions.js';
import { forceHazardWarn } from './hazards.js';
import { forcePhase, setSecondsLeft } from './rules.js';
import { emit } from './events.js';

const F = BALANCE.field;
const PR = BALANCE.player.radius;
const KI_MAX = BALANCE.ki.max;
const STRIKES = ['jab', 'hook', 'roundhouse', 'barge', 'slide'];
const PHASES = ['halftime', 'fulltime', 'golden'];
const NEEDS_PLAY = ['special', 'ball', 'give', 'place', 'hit', 'knockdown', 'shot', 'goal'];

// ── 해시 ───────────────────────────────────────────────────────────────────────

function r4(v) {
  return (Math.round(v * 1e4) / 1e4).toFixed(4);
}

function worldParts(match, out) {
  out.push(match.score[0], match.score[1]);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; out.push(r4(p.x), r4(p.z), r4(p.y), p.state, r4(p.ki)); }
  const b = match.ball;
  out.push(r4(b.x), r4(b.y), r4(b.z));
  return out;
}

function hex(h) {
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function worldHash(match) {
  const parts = worldParts(match, []);
  parts.push(match.rng.sim.s, match.rng.ai.s);
  return hex(hashSeed(parts.join('|')));
}

/** 8.3절 6번: tick · simTick · phase · score · 선수 · 공 · rng 셋. */
export function stateHash(match) {
  const parts = [match.tick, match.simTick, match.phase];
  worldParts(match, parts);
  parts.push(match.rng.sim.s, match.rng.ai.s, match.rng.cos.s);
  return hex(hashSeed(parts.join('|')));
}

// ── 디버그 시나리오 (8.7절) ─────────────────────────────────────────────────────

function isPid(v) { return Number.isInteger(v) && v >= 0 && v < 10; }
function num(v, d) { return Number.isFinite(v) ? v : d; }

/** 그 필살기의 주인 (궁극기는 그 궁극기를 쓸 수 있는 주장). */
function specialOwner(match, id) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    const sp = p.d.sp;
    if (sp.shot === id || sp.dribble === id || sp.defense === id || sp.save === id || sp.ultimate === id) return p;
  }
  return null;
}

function validate(match, sc) {
  if (!sc || typeof sc !== 'object' || typeof sc.type !== 'string') return false;
  if (match.phase === 'ended') return false;
  switch (sc.type) {
    case 'special': {
      if (typeof sc.id !== 'string' || !specialOwner(match, sc.id)) return false;
      try { getSpecial(sc.id); } catch { return false; }
      return true;
    }
    case 'ki': return Number.isFinite(sc.value) && (sc.team === undefined || sc.team === 0 || sc.team === 1);
    case 'ball': return sc.pass === undefined || stagedCrossOk(match, sc.pass);
    case 'give': case 'knockdown': return isPid(sc.player) && match.players[sc.player].state !== 'out';
    case 'place': return isPid(sc.player) && Number.isFinite(sc.x) && Number.isFinite(sc.z);
    case 'hit': return isPid(sc.attacker) && isPid(sc.victim) && sc.attacker !== sc.victim && STRIKES.includes(sc.kind || 'jab');
    case 'shot': return isPid(sc.player) && match.players[sc.player].state !== 'out';
    case 'goal': return sc.team === 0 || sc.team === 1;
    case 'clock': return Number.isFinite(sc.secondsLeft) && sc.secondsLeft >= 0 && match.period !== 3;
    case 'hazard': {
      const h = match.hazards[sc.idx];
      return Number.isInteger(sc.idx) && !!h && h.stage !== 'off' && ['tide', 'meteor', 'vent', 'gust'].includes(h.type);
    }
    case 'phase': return PHASES.includes(sc.phase);
    default: return false;
  }
}

/** { type:'ball', pass } 의 pass: 같은 팀의 from · to, 떨어질 자리 tx · tz, 닿기까지의 틱 ticks (연습이 동료의 크로스를 흉내 낸다) */
function stagedCrossOk(match, q) {
  return !!q && q.kind === 'cross' && isPid(q.from) && isPid(q.to) && q.from !== q.to
    && match.players[q.from].team === match.players[q.to].team
    && Number.isFinite(q.tx) && Number.isFinite(q.tz) && Number.isFinite(q.ticks) && q.ticks > 0;
}

/** 8.7절. 다음 step 부터 효과가 난다. 할 수 없으면 false. */
export function debugScenario(match, scenario) {
  if (!validate(match, scenario)) return false;
  match.core.dbg.push(JSON.parse(JSON.stringify(scenario)));
  return true;
}

/** 선수를 옮긴다 (tp = true, 직전 값도 맞춘다). */
function teleport(p, x, z, yaw) {
  p.x = clamp(x, -(F.halfLength - PR), F.halfLength - PR);
  p.z = clamp(z, -(F.halfWidth - PR), F.halfWidth - PR);
  p.y = 0; p.vx = 0; p.vy = 0; p.vz = 0; p.speed = 0; p.grounded = true;
  if (Number.isFinite(yaw)) p.yaw = yaw;
  p.px = p.x; p.py = 0; p.pz = p.z; p.pyaw = p.yaw; p.tp = true;
}

function face(p, x, z) {
  p.yaw = Math.atan2(x - p.x, z - p.z);
  p.pyaw = p.yaw;
}

/** 공을 그 선수 발밑으로 옮겨 준다. */
function giveTo(match, p) {
  if (p.state !== 'idle' && p.state !== 'move') setState(match, p, 'idle');
  const b = match.ball;
  b.x = p.x + Math.sin(p.yaw) * 0.5; b.z = p.z + Math.cos(p.yaw) * 0.5; b.y = ballRadius(b);
  b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = true;
  ballGive(match, p, 'drop');
}

function fillKi(p) {
  p.ki = KI_MAX;
}

function opponentNear(match, p) {
  let best = null; let bestD = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team === p.team || q.isGK || q.state === 'out') continue;
    const d = hyp2(q.x - p.x, q.z - p.z);
    if (d < bestD) { best = q; bestD = d; }
  }
  return best;
}

/** { type:'special', id } — 주인의 기력을 채우고 종류에 맞는 자리 · 공을 주고 다음 틱에 발동. */
function stageSpecial(match, sc) {
  const owner = specialOwner(match, sc.id);
  const kind = getSpecial(sc.id).kind;
  const core = match.core;
  const dir = match.teams[owner.team].dir;
  if (match.spx && match.spx.calm) match.spx.calm = { at: -1e6, own: [-1e6, -1e6] };      // 시킨 대로 바로 쓴다: 앞 필살기 뒤의 쉬는 틱을 지운다
  if (kind === 'save') {
    // 상대 공격수가 자기 필살 슛을 쏘고 이 골키퍼가 맞선다. 맞설지는 sim-specials 가 core.dbgSave 를 보고 정한다.
    // 계약과 다름: "반드시 맞서게" 하는 결정은 sim-specials 의 몫이라 sim-core 는 core.dbgSave 로 알리기만 한다.
    let shooter = null;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_]; if (q.team !== owner.team && !q.isGK && q.d.sp.shot && (!shooter || q.role === 'FW')) shooter = q; }
    if (!shooter) return;
    const sdir = -dir;
    teleport(shooter, (F.halfLength - 14) * sdir, 0, sdir > 0 ? Math.PI / 2 : -Math.PI / 2);
    fillKi(shooter); fillKi(owner);
    giveTo(match, shooter);
    core.dbgSave = owner.id;
    core.dbgSpecial = { player: shooter.id, kind: 'shot' };
    return;
  }
  fillKi(owner);
  if (owner.isGK) return;
  const fwd = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  if (kind === 'shot' || kind === 'ultimate') {
    teleport(owner, (F.halfLength - 14) * dir, 0, fwd);
    giveTo(match, owner);
    // 계약과 다름: 8.7절은 주인의 기력만 채운다. 막는 팀을 사람이 조종하면 그 골키퍼의 기력도 채워
    // 18.4절 M3 의 사람 골키퍼 시험(?auto=match&human=0&special=<팀 1 의 필살 슛>)에서 타이밍 고리와 격돌 막대가 반드시 뜨게 한다.
    // AI 끼리의 경기(simtest · 스크린샷 프리셋)는 바뀌지 않는다.
    if (match.teams[1 - owner.team].human >= 0) {
      for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_]; if (q.team !== owner.team && q.isGK) fillKi(q); }
    }
  } else if (kind === 'dribble') {
    teleport(owner, -2 * dir, 0, fwd);
    giveTo(match, owner);
  } else if (kind === 'defense') {
    const carrier = opponentNear(match, owner);
    if (carrier) {
      teleport(carrier, -8 * dir, 0, -fwd);
      giveTo(match, carrier);
      teleport(owner, carrier.x - 3 * dir, carrier.z, fwd);
      face(owner, carrier.x, carrier.z);
    }
  }
  core.dbgSpecial = { player: owner.id, kind };
}

function stageHit(match, sc) {
  const a = match.players[sc.attacker];
  const v = match.players[sc.victim];
  for (const p of [a, v]) if (p.state !== 'idle' && p.state !== 'move' && p.state !== 'out') setState(match, p, 'idle');
  const yaw = Math.atan2(v.x - a.x, v.z - a.z);
  const ok = Number.isFinite(yaw) && hyp2(v.x - a.x, v.z - a.z) > 1e-3;
  const ux = ok ? Math.sin(yaw) : 1; const uz = ok ? Math.cos(yaw) : 0;
  teleport(v, a.x + ux * 0.9, a.z + uz * 0.9);
  face(a, v.x, v.z); face(v, a.x, a.z);
  match.core.dbgHits.push(buildDebugHit(match, a, v, sc.kind || 'jab'));
}

function stageGoal(match, sc) {
  const d = match.teams[sc.team].dir;
  let scorer = null;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_]; if (q.team === sc.team && !q.isGK && q.state !== 'out' && (!scorer || q.role === 'FW')) scorer = q; }
  const x = (F.halfLength + 0.6) * d;
  ballFree(match, { x, y: 0.6, z: 0, vx: 3 * d, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }, scorer ? scorer.id : -1);
  const b = match.ball;
  b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = true;
  b.pass = null; b.shot = null;
}

function applyOne(match, sc) {
  const P = match.players;
  switch (sc.type) {
    case 'special': stageSpecial(match, sc); break;
    case 'ki':
      for (const p of P) if (sc.team === undefined || p.team === sc.team) p.ki = clamp(sc.value, 0, KI_MAX);
      break;
    case 'ball': {
      const b = match.ball;
      ballFree(match, { x: num(sc.x, b.x), y: num(sc.y, b.y), z: num(sc.z, b.z), vx: num(sc.vx, 0), vy: num(sc.vy, 0), vz: num(sc.vz, 0) }, -1);
      b.px = b.x; b.py = b.y; b.pz = b.z; b.tp = true;
      b.pass = null; b.shot = null;
      if (sc.pass) {
        // 동료가 올린 크로스와 같은 값 (actions.js 의 크로스를 찬 틱): 헤딩 고리(hint.hd) · 받기 도움 · 누르는 창이 경기와 똑같이 돈다
        const q = sc.pass; const now = match.simTick; const ticks = Math.round(q.ticks);
        b.pass = { from: q.from, to: q.to, kind: 'cross', tick: now, oneTouch: false, tx: q.tx, tz: q.tz, ty: num(q.ty, BALANCE.aerial.header.yMin), arrive: now + ticks, kickX: b.x, kickZ: b.z, kickTick: now, near: 0 };
        b.lastTouch = q.from; b.lastTouchTeam = P[q.from].team; b.lastTouchTick = now;
        emit(match, 'crossAim', { by: q.from, to: q.to, x: q.tx, z: q.tz, ticks });
      }
      break;
    }
    case 'give': giveTo(match, P[sc.player]); break;
    case 'place': {
      const p = P[sc.player];
      const hadBall = p.hasBall;
      const x0 = p.x; const z0 = p.z; const yaw0 = p.yaw;
      teleport(p, sc.x, sc.z, sc.yaw);
      if (sc.glide === true) {                       // 순간이동이 아니라 미끄러져 옮김: 그림이 앞 틱에서 이어지고 달리는 몸짓이 나온다 (연습의 물러서기)
        p.px = x0; p.pz = z0; p.pyaw = yaw0; p.tp = false;
        p.vx = (p.x - x0) * 60; p.vz = (p.z - z0) * 60; p.speed = hyp2(p.vx, p.vz);
      }
      if (hadBall) { const b = match.ball; b.x = p.x; b.z = p.z; b.px = b.x; b.pz = b.z; b.tp = true; }
      break;
    }
    case 'hit': stageHit(match, sc); break;
    case 'knockdown': {
      const p = P[sc.player];
      if (!allowedTransition(p.state, 'down', p.isGK)) setState(match, p, 'idle');
      knockdown(match, p, { by: -1, cause: 'poise' });
      break;
    }
    case 'shot': {
      const p = P[sc.player];
      if (!p.hasBall) giveTo(match, p);
      forceShot(match, p, num(sc.charge, 1));
      break;
    }
    case 'goal': stageGoal(match, sc); break;
    case 'clock': setSecondsLeft(match, sc.secondsLeft); break;
    case 'hazard': forceHazardWarn(match, sc.idx); break;
    case 'phase': forcePhase(match, sc.phase); break;
    default: break;
  }
}

/** step 0단계 (스냅숏 뒤). 선수 · 공을 다루는 장면은 play 일 때만 적용하고, 아니면 다음 틱까지 남겨 둔다. */
export function applyDebug(match) {
  const q = match.core.dbg;
  if (!q.length) return;
  const keep = [];
  for (const sc of q) {
    if (NEEDS_PLAY.includes(sc.type) && match.phase !== 'play') { keep.push(sc); continue; }
    if (match.phase === 'ended') continue;
    applyOne(match, sc);
  }
  match.core.dbg = keep;
}

// ── 불변식 (cfg.debug) ──────────────────────────────────────────────────────────

const P_NUMS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'ki', 'stamina', 'poise'];
const B_NUMS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'wz'];
const BALL_X = F.halfLength + F.goal.depth + 0.5;
const BALL_Z = F.halfWidth + 0.5;
const PL_X = F.halfLength - PR + 0.001;
const PL_Z = F.halfWidth - PR + 0.001;

/** 16.6절의 finite · bounds 와 소유의 짝. 위반이 없으면 빈 배열. */
export function checkInvariants(match) {
  const errs = [];
  const b = match.ball;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    for (const k of P_NUMS) if (!Number.isFinite(p[k])) errs.push(`player ${p.id}.${k} not finite (${p[k]})`);
    if (Math.abs(p.x) > PL_X || Math.abs(p.z) > PL_Z || p.y < -0.05 || p.y > 30) errs.push(`player ${p.id} out of bounds (${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)})`);
    if (p.hasBall !== (b.owner === p.id)) errs.push(`player ${p.id}.hasBall ${p.hasBall} but ball.owner ${b.owner}`);
  }
  for (const k of B_NUMS) if (!Number.isFinite(b[k])) errs.push(`ball.${k} not finite (${b[k]})`);
  if (Math.abs(b.x) > BALL_X || Math.abs(b.z) > BALL_Z || b.y < -0.05 || b.y > 120) errs.push(`ball out of bounds (${b.x.toFixed(3)}, ${b.y.toFixed(3)}, ${b.z.toFixed(3)})`);
  const owned = b.mode === 'owned' || b.mode === 'held';
  if (owned !== (b.owner >= 0)) errs.push(`ball.mode ${b.mode} with owner ${b.owner}`);
  if (!Number.isFinite(match.time.scale) || !Number.isFinite(match.clock.ticks)) errs.push('time.scale/clock.ticks not finite');
  return errs;
}
