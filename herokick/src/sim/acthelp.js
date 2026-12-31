// src/sim/acthelp.js — actions.js 와 shoot.js 가 같이 쓰는 작은 도우미 (FOOTBALL2_SPEC 9.2절 0단계에서 actions.js 에서 옮김).
//# allFunctionsCalledOnLoad
//
// 0단계 뒤 동결: P(actions.js) · S(shoot.js) 는 읽기만 한다. 바꿔야 하면 .work/fb2_requests.md 에 요청을 남긴다(9.5절).
// 내보냄: dirOf · attackGoalX · yawOf (팀 방향 · 상대 골문 x · 방향각) · gauss · isAiControlled · aiDiff · opponentNear · stickOf ·
//         aimDir · aimLatched(match, p, windowTicks) · spendStamina · footFor · footScale · drive · hold · setVel · toFree · cineFor
// 함수 몸통은 옮기기 전과 한 글자도 다르지 않다 (결과가 바뀌지 않는 순수 이동). 뒤에 더한 것: 주발(footFor 의 센 발 · footScale) — 도전 모드의 일반 선수만 쓰고 영웅은 그대로다.

import { BALANCE } from '../data/index.js';
import { wrapAngle, hyp2 } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit } from './events.js';
import { setState } from './players.js';
import { surfaceAt } from './hazards.js';

const PL = BALANCE.player;
const CB = BALANCE.combat;
const IN = BALANCE.input;
const DR = BALANCE.dribble;
const F = BALANCE.field;
const L = F.halfLength;

export const dirOf = (team) => (team === 0 ? 1 : -1);
export const attackGoalX = (p) => L * dirOf(p.team);
export const yawOf = (x, z) => Math.atan2(x, z);

/** 평균 0, 표준편차 1 에 가까운 값 (균등 넷의 합). 난수 rng.sim 을 네 번 쓴다. */
export function gauss(rng) {
  return (rand(rng) + rand(rng) + rand(rng) + rand(rng) - 2) * 1.7320508;
}

export function isAiControlled(match, p) {
  return p.ctrl < 0 && match.teams[p.team].human < 0;
}

/** 컴퓨터 팀 선수의 난이도 줄. 패스의 어긋남(passError)은 이 길로만 읽히므로 색깔(POLISH_SPEC 3.5)도 여기서 돌려준다. */
export function aiDiff(match, p) {
  const R = match.core.diffRow;
  return R ? R[p.team] : BALANCE.ai.difficulty[match.cfg.difficulty[p.team]];
}

export function opponentNear(match, p, r) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team !== p.team && o.state !== 'out' && hyp2(o.x - p.x, o.z - p.z) <= r) return true;
  }
  return false;
}

export function stickOf(p) {
  let x = p.cmd.mx; let z = p.cmd.mz;
  let m = hyp2(x, z);
  if (!(m >= IN.stickDeadzone)) return { x: 0, z: 0, m: 0 };
  if (m > 1) { x /= m; z /= m; m = 1; }
  return { x, z, m };
}

/** 스틱이 중립이면 몸 방향. */
export function aimDir(p) {
  const s = stickOf(p);
  if (s.m >= IN.aimNeutral) return { x: s.x / s.m, z: s.z / s.m };
  return { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
}

/**
 * 사람의 패스 · 크로스 · 태클 조준 (끝내는 단추와 같은 틱에 방향키를 놓는 키보드 습관): 지금 스틱, 중립이면 windowTicks 틱 안에 마지막으로 민 스틱
 * (input.latch 가 적는 p.aimX/aimZ · core.pl.aimT), 그것도 없으면 몸 방향. stick = 스틱(또는 잡아 둔 스틱)에서 왔는가. AI 는 지금 스틱만.
 */
export function aimLatched(match, p, windowTicks) {
  const s = stickOf(p);
  if (s.m >= IN.aimNeutral) return { x: s.x / s.m, z: s.z / s.m, stick: true };
  const pl = match.core.pl[p.id];
  if (p.ctrl >= 0 && Number.isFinite(pl.aimT) && match.simTick - pl.aimT <= Math.max(IN.aimLatchTicks, windowTicks || 0)) {
    const m = hyp2(p.aimX, p.aimZ) || 1;
    return { x: p.aimX / m, z: p.aimZ / m, stick: true };
  }
  return { x: Math.sin(p.yaw), z: Math.cos(p.yaw), stick: false };
}

export function spendStamina(p, cost) {
  p.stamina = Math.max(0, p.stamina - cost);
  p.staminaDelay = PL.stamina.regenDelayTicks;
}

export function footFor(p, ux, uz) {
  const side = Math.sin(p.yaw) * uz - Math.cos(p.yaw) * ux;
  const F = p.d.foot;
  if (F && !F.both && Math.abs(side) < FRONT && Math.sin(p.yaw) * ux + Math.cos(p.yaw) * uz > 0) return F.main;
  return side > 0 ? 'L' : 'R';
}
const FRONT = Math.sin((PL.foot.frontDeg * Math.PI) / 180);

/** 그쪽으로 찰 때의 세기 배수 (주발 — 발 능력치가 없는 영웅은 1) */
export function footScale(p, ux, uz) { return p.d.foot ? p.d.foot[footFor(p, ux, uz)] : 1; }

// ── 이동 목표 (7단계가 쓴다) ────────────────────────────────────────────────────

export function drive(match, p, scale, turnScale) {
  const pl = match.core.pl[p.id];
  let sx = p.cmd.mx; let sz = p.cmd.mz;             // stickOf 와 같은 셈: 열 명이 틱마다 부르므로 답을 담을 물건을 만들지 않는다
  let sm = hyp2(sx, sz);
  if (!(sm >= IN.stickDeadzone)) { sx = 0; sz = 0; sm = 0; } else if (sm > 1) { sx /= sm; sz /= sm; sm = 1; }
  p.moveX = sm > 0 ? sx / sm : 0;
  p.moveZ = sm > 0 ? sz / sm : 0;
  const run = sm >= IN.walkThreshold;
  const sprint = run && p.cmd.sprint && !p.exhausted && p.stamina > 0;
  p.sprinting = sprint;
  let speed = 0;
  if (sm > 0) {
    if (!run) speed = PL.speed.walk;
    else if (sprint) speed = p.d.sprintSpeed * (p.hasBall ? (p.d.own ? p.d.own.ballRun : PL.speed.ballSprintScale) : 1);
    else speed = p.d.runSpeed * (p.hasBall ? PL.speed.ballRunScale : 1) * (p.exhausted ? PL.speed.exhaustedScale : 1);
  }
  speed *= scale * surfaceAt(match, p.x, p.z).moveScale;
  if (isAiControlled(match, p)) speed *= aiDiff(match, p).speedScale;
  if (p.burst > 0) speed *= CB.perfectDodge.spinBurstScale;
  if (pl.slowT > 0) speed *= CB.bodyContest.carrierSlowScale;     // 몸싸움에서 밀림 (GDD 6.2)
  let turn;
  if (p.hasBall) turn = sprint ? p.d.turnBallSprint : p.d.turnBallRun;
  else turn = !run ? PL.turn.idle : sprint ? PL.turn.sprint : PL.turn.run;
  // 급정지 턴 (GDD 4.3)
  if (p.hasBall && sprint && p.cutback <= 0 && sm > 0 && p.speed > p.d.runSpeed * 0.9) {
    const dv = Math.abs(wrapAngle(yawOf(sx, sz) - yawOf(p.vx, p.vz)));
    if (dv > PL.turn.cutbackAngle) {
      p.cutback = PL.turn.cutbackTicks;
      match.ball.exposed = Math.max(match.ball.exposed, DR.exposed.cutbackTicks);
      emit(match, 'cutback', { by: p.id, x: p.x, z: p.z });
    }
  }
  if (p.cutback > 0) { speed *= PL.turn.cutbackSpeedScale; turn = PL.turn.idle; }
  pl.turn = turn * turnScale;
  pl.alongYaw = p.hasBall && sm > 0;
  if (sm > 0) {
    pl.tvx = (sx / sm) * speed; pl.tvz = (sz / sm) * speed;
    pl.tyaw = yawOf(sx, sz);
  } else { pl.tvx = 0; pl.tvz = 0; pl.tyaw = p.yaw; }
  if (p.state === 'idle' || p.state === 'move') {
    const want = sm > 0 || p.speed > 0.3 ? 'move' : 'idle';
    if (want !== p.state) setState(match, p, want);
  }
}

export function hold(match, p) {
  const pl = match.core.pl[p.id];
  pl.tvx = 0; pl.tvz = 0; pl.tyaw = p.yaw; pl.alongYaw = false;
  p.moveX = 0; p.moveZ = 0; p.sprinting = false;
}

export function setVel(p, ux, uz, speed) {
  p.vx = ux * speed; p.vz = uz * speed;
}

// ── 상태의 진행 ────────────────────────────────────────────────────────────────

export function toFree(match, p) {
  setState(match, p, p.speed > 0.3 ? 'move' : 'idle');
}

export function cineFor(match, id) {
  if (match.cine && match.cine.by === id) return true;
  for (let i_ = 0, l_ = match.cineQ; i_ < l_.length; i_++) { const c = l_[i_]; if (c.by === id) return true; }
  return false;
}
