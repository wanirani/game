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
import { clamp, hyp2, approachAngle } from '../core/math.js';
import { setState, knockdown, allowedTransition } from './players.js';
import { ballGive, ballFree, ballRadius } from './physics.js';
import { buildDebugHit } from './combat.js';
import { forceShot } from './actions.js';
import { forceHazardWarn } from './hazards.js';
import { switchControl } from './input.js';
import { forcePhase, setSecondsLeft } from './rules.js';
import { emit } from './events.js';

const F = BALANCE.field;
const PR = BALANCE.player.radius;
const KI_MAX = BALANCE.ki.max;
const STRIKES = ['jab', 'hook', 'roundhouse', 'barge', 'slide'];
const PHASES = ['halftime', 'fulltime', 'golden'];
const NEEDS_PLAY = ['special', 'ball', 'give', 'place', 'hit', 'knockdown', 'shot', 'goal', 'drive', 'emote', 'ctrl'];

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
    case 'drive': return isPid(sc.player) && (sc.off === true || sc.hold === true || (Number.isFinite(sc.x) && Number.isFinite(sc.z)));
    case 'ctrl': return isPid(sc.player) && match.teams[match.players[sc.player].team].human >= 0;
    case 'emote': return isPid(sc.player) && match.players[sc.player].state !== 'out' && (sc.sub === undefined || typeof sc.sub === 'string');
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

/** { type:'ball', pass } 의 pass: 같은 팀의 from · to, 떨어질 자리 tx · tz, 닿기까지의 틱 ticks (연습이 동료의 크로스를 흉내 낸다). kind 'ground' = 벽에서 돌아오는 땅볼 (훈련장) */
function stagedCrossOk(match, q) {
  return !!q && (q.kind === 'cross' || q.kind === 'ground') && isPid(q.from) && isPid(q.to) && q.from !== q.to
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

// ── 이끌기 (GROW_SPEC 4.9): 훈련장의 선수를 자리에 세우거나, 흔들거나, 한 점으로 달리게 한다 ──────────────────
//
// { type:'drive', player, x, z, yaw, speed, amp, every, phase, grow, sx, sz, trap }   다른 선수. speed 0 이면 그 자리에 서고, 아니면 지금 자리에서 (x, z) 로 그 빠르기로 달린다.
//      amp m · every 틱의 물결로 흔들린다(grow 틱에 걸쳐 커진다). 물결의 방향은 달리면 길의 옆, 서면 (sx, sz)(없으면 z). 서 있는 동안 scripted 라 생각도 받기도 하지 않는다.
//      trap 이면 제게 온 패스가 낮게 닿을 때만 scripted 를 풀어 발밑에 받는다.
// { type:'drive', player, x, z, slow, pull }   사람의 선수: 달리기를 slow 배로 줄인다(스틱은 겨냥만 한다). 공이 떠나 있는 동안 pull m/s 로 (x, z) 에 걸어 돌아온다.
// { type:'drive', player, hold: true }  지금 보는 쪽 그대로 그 자리에 붙잡는다 (준비, 시작!의 사이).
// { type:'drive', player, off: true }   그만둔다.
// 쓰는 경기(훈련장)에만 core.drv 가 생기고, 다른 경기의 한 틱은 비교 한 번이다. 시간이 멈춘 선수(히트스톱)는 물결도 멈춘다.

const TOUCH = 21;            // 이끄는 선수가 공을 치는 사이 (틱)
const RUN_BACK = 7.5;        // 밀려난 선수가 제자리로 돌아가는 빠르기 m/s

function stageDrive(match, sc) {
  const core = match.core;
  if (!core.drv) core.drv = new Array(10).fill(null);
  const p = match.players[sc.player];
  if (sc.off === true) { if (core.drv[p.id]) { core.drv[p.id] = null; p.scripted = false; } return; }
  if (sc.hold === true) sc = { ...sc, x: p.x, z: p.z, yaw: p.yaw };
  const dx = sc.x - p.x; const dz = sc.z - p.z; const len = hyp2(dx, dz); const speed = num(sc.speed, 0); const run = speed > 0 && len > 0.01;
  core.drv[p.id] = {
    x: run ? p.x : sc.x, z: run ? p.z : sc.z, ux: run ? dx / len : 0, uz: run ? dz / len : 0, len: run ? len : 0, speed,
    sx: run ? -dz / len : num(sc.sx, 0), sz: run ? dx / len : num(sc.sz, sc.sx === undefined ? 1 : 0),
    amp: num(sc.amp, 0), every: Math.max(1, num(sc.every, 120)), phase: num(sc.phase, 0), grow: Math.max(1, num(sc.grow, 1)),
    yaw: num(sc.yaw, NaN), trap: sc.trap === true, slow: num(sc.slow, 0), pull: num(sc.pull, 0), k: 0, tb: 0,
  };
}

function driveAll(match) {
  const D = match.core.drv; const b = match.ball;
  for (let i = 0; i < 10; i++) {
    const d = D[i];
    if (!d) continue;
    const p = match.players[i];
    if (d.slow > 0) {
      const pl = match.core.pl[i];
      if (!(pl.slow2T > 3)) { pl.slow2T = 3; pl.slow2 = d.slow; }
      const hx = d.x - p.x; const hz = d.z - p.z; const hd = hyp2(hx, hz);
      if (d.pull > 0 && hd > 0.25 && !p.hasBall && p.ts > 0 && p.grounded && (p.state === 'idle' || p.state === 'move')) { p.vx = hx / hd * d.pull; p.vz = hz / hd * d.pull; }
      continue;
    }
    const mine = d.trap && b.mode === 'free' && b.pass !== null && b.pass.to === i && b.y < 1.2 && hyp2(b.x - p.x, b.z - p.z) < 3;
    p.scripted = !mine;
    if ((p.state !== 'idle' && p.state !== 'move') || !(p.ts > 0) || !p.grounded) continue;
    d.k += p.ts;
    const far = Math.min(d.len, d.speed * d.k / 60);
    const w = d.amp > 0 ? d.amp * Math.min(1, d.k / d.grow) * Math.sin(2 * Math.PI * d.k / d.every + d.phase) : 0;
    const dx = d.x + d.ux * far + d.sx * w - p.x; const dz = d.z + d.uz * far + d.sz * w - p.z;
    const m = hyp2(dx, dz) * 60; const top = Math.max(RUN_BACK, d.speed * 1.6); const k = m > top ? top / m : 1;
    p.vx = dx * 60 * k; p.vz = dz * 60 * k;
    const go = m * k > 0.6;
    if (go || Number.isFinite(d.yaw)) {
      const want = go && !(d.len === 0 && Number.isFinite(d.yaw) && m < 2.4) ? Math.atan2(dx, dz) : d.yaw;
      if (Number.isFinite(want)) p.yaw = approachAngle(p.yaw, want, 0.16);
    }
    if (p.hasBall && b.mode === 'owned' && b.y < 0.2 && go) {
      // 몰고 가는 공: 경기의 드리블은 스틱에서 나오는데 이 선수는 스틱이 없다. TOUCH 틱마다 한 번 치고 그 사이 공이 발 앞에서 멀어졌다 돌아온다
      const c = match.core; const q = (d.tb % TOUCH) / TOUCH; const gap = 0.5 + 0.45 * Math.sin(Math.PI * q); const ux = Math.sin(p.yaw); const uz = Math.cos(p.yaw);
      if (d.tb % TOUCH === 0) emit(match, 'touch', { by: i, x: b.x, z: b.z, sprint: false });
      d.tb += 1; c.touch = 0; c.touchPush = 999; c.gather = Math.max(c.gather, 2);
      const vx = (p.x + p.vx / 60 + ux * gap - b.x) * 60; const vz = (p.z + p.vz / 60 + uz * gap - b.z) * 60; const v = hyp2(vx, vz); const lim = v > 12 ? 12 / v : 1;
      b.vx = vx * lim; b.vz = vz * lim;
    }
  }
}

function applyOne(match, sc) {
  const P = match.players;
  switch (sc.type) {
    case 'drive': stageDrive(match, sc); break;
    case 'ctrl': switchControl(match, P[sc.player].team, sc.player, false, 'button'); break;
    case 'emote': {                                  // 구경하는 동료의 몸짓 (sub 가 없으면 그만둔다)
      const p = P[sc.player];
      if (sc.swing > 0) { setState(match, p, 'kick', { sub: 'lob', len: sc.swing + 16, act: { contact: sc.swing, done: true, foot: 'R', to: -1 } }); break; }      // 공 없이 차는 몸짓: 공은 'ball' 장면이 보낸다
      if (sc.sub === undefined) { if (p.state === 'emote') setState(match, p, 'idle'); } else setState(match, p, 'emote', { sub: sc.sub, act: { lead: sc.lead === true } });
      break;
    }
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
        b.pass = { from: q.from, to: q.to, kind: q.kind, tick: now, oneTouch: false, tx: q.tx, tz: q.tz, ty: num(q.ty, BALANCE.aerial.header.yMin), arrive: now + ticks, kickX: b.x, kickZ: b.z, kickTick: now, near: 0 };
        b.lastTouch = q.from; b.lastTouchTeam = P[q.from].team; b.lastTouchTick = now;
        if (q.kind === 'cross') emit(match, 'crossAim', { by: q.from, to: q.to, x: q.tx, z: q.tz, ticks });
      }
      break;
    }
    case 'give': giveTo(match, P[sc.player]); break;
    case 'place': {
      const p = P[sc.player];
      const hadBall = p.hasBall;
      const x0 = p.x; const z0 = p.z; const yaw0 = p.yaw;
      if (sc.fresh === true && p.state !== 'out') {          // 훈련장의 새 판: 하던 몸짓을 끊고 숨을 채운다
        if (p.state !== 'idle' && p.state !== 'move') setState(match, p, 'idle');
        p.stamina = BALANCE.player.stamina.max; p.exhausted = false; p.poise = p.d.poiseMax; p.hitStop = 0; p.reacq = 0;
      }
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
      forceShot(match, p, num(sc.charge, 1), sc.tz);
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
  if (match.core.drv && match.phase === 'play') driveAll(match);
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
