// src/sim/actions.js — 선수의 행동 (GDD 4 · 6 · 7장, ARCHITECTURE 5 · 6장, 7장 6 · 10단계).
//
//   stepActions(match)     7장 6단계: 선수 id 순서로 선입력 · 명령 → 이동 목표 · 새 행동 · 상태 진행 · 접촉 틱의 킥.
//                          끝에 specials.commitSpecialRequests(match).
//   BALL_HOOKS             7장 10단계의 훅 { capture, bodies } — 받기 · 가로채기 · 골키퍼 손 · 몸에 맞음
//   groundPassSpeed · lobPassSpeed · solveShot    GDD 6.4 · 6.5 의 식 (simtest physics 도 쓴다)
//
// 패스(땅볼 · 강한 · 스루 · 로빙) · 원터치(GDD 6.3 · 6.4) · 받는 선수의 자동 접근, 슛 충전과 발사 · 감아차기, 받기,
// 발리 · 헤딩 · 오버헤드(이상적인 접촉 틱의 타이밍 · 공중 경합), 3연타 · 어깨치기 · 슬라이딩 · 구르기 · 스핀,
// 넘어짐 · 일어나기 · 속박의 진행. 몸싸움(6.2)의 판정은 combat.js, 그 느려짐(slowT)은 여기 drive 가 쓴다.

import { BALANCE } from '../data/index.js';
import { clamp, wrapAngle, crossed } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, modsOf } from './events.js';
import { setState, canAct, addKi, stagger, isHittable } from './players.js';
import { ballGive, ballKick, ballRadius, predictBall, predictPath, simulateLaunch } from './physics.js';
import { surfaceAt, pitchOf, pitchHazard } from './hazards.js';
import { applyFeel } from './time.js';
import { strikeDef } from './combat.js';
import { keeperStep, keeperCapture, releaseKeeperKick } from './keeper.js';
import { onHumanPass, modeOf } from './switching.js';

const PL = BALANCE.player;
const PS = BALANCE.pass;
const SH = BALANCE.shot;
const TR = BALANCE.trap;
const AE = BALANCE.aerial;
const CB = BALANCE.combat;
const IN = BALANCE.input;
const DR = BALANCE.dribble;
const F = BALANCE.field;
const KI = BALANCE.ki.gain;
const SPP = BALANCE.special.power;
const L = F.halfLength;
// 계약과 다름: GDD 6.3 은 원터치 슛의 세기를 정하지 않았다. 충전 0.5(24틱, "낮고 빠른 슛")로 둔다 —
// 충전 없이 최고 속도가 나오는 것은 발리 · 오버헤드뿐이라는 GDD 6.7 을 지킨다.
const ONE_TOUCH_SHOT_HOLD = Math.round(SH.chargeMaxTicks * 0.5);

const dirOf = (team) => (team === 0 ? 1 : -1);
const attackGoalX = (p) => L * dirOf(p.team);
const yawOf = (x, z) => Math.atan2(x, z);

/** 평균 0, 표준편차 1 에 가까운 값 (균등 넷의 합). 난수 rng.sim 을 네 번 쓴다. */
function gauss(rng) {
  return (rand(rng) + rand(rng) + rand(rng) + rand(rng) - 2) * 1.7320508;
}

function isAiControlled(match, p) {
  return p.ctrl < 0 && match.teams[p.team].human < 0;
}

function aiDiff(match, p) {
  return BALANCE.ai.difficulty[match.cfg.difficulty[p.team]];
}

function opponentNear(match, p, r) {
  for (const o of match.players) {
    if (o.team !== p.team && o.state !== 'out' && Math.hypot(o.x - p.x, o.z - p.z) <= r) return true;
  }
  return false;
}

function stickOf(p) {
  let x = p.cmd.mx; let z = p.cmd.mz;
  let m = Math.hypot(x, z);
  if (!(m >= IN.stickDeadzone)) return { x: 0, z: 0, m: 0 };
  if (m > 1) { x /= m; z /= m; m = 1; }
  return { x, z, m };
}

/** 스틱이 중립이면 몸 방향. */
function aimDir(p) {
  const s = stickOf(p);
  if (s.m >= IN.aimNeutral) return { x: s.x / s.m, z: s.z / s.m };
  return { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
}

/**
 * 사람의 패스 · 크로스 · 태클 조준 (끝내는 단추와 같은 틱에 방향키를 놓는 키보드 습관): 지금 스틱, 중립이면 windowTicks 틱 안에 마지막으로 민 스틱
 * (input.latch 가 적는 p.aimX/aimZ · core.pl.aimT), 그것도 없으면 몸 방향. stick = 스틱(또는 잡아 둔 스틱)에서 왔는가. AI 는 지금 스틱만.
 */
function aimLatched(match, p, windowTicks) {
  const s = stickOf(p);
  if (s.m >= IN.aimNeutral) return { x: s.x / s.m, z: s.z / s.m, stick: true };
  const pl = match.core.pl[p.id];
  if (p.ctrl >= 0 && Number.isFinite(pl.aimT) && match.simTick - pl.aimT <= Math.max(IN.aimLatchTicks, windowTicks || 0)) {
    const m = Math.hypot(p.aimX, p.aimZ) || 1;
    return { x: p.aimX / m, z: p.aimZ / m, stick: true };
  }
  return { x: Math.sin(p.yaw), z: Math.cos(p.yaw), stick: false };
}

function spendStamina(p, cost) {
  p.stamina = Math.max(0, p.stamina - cost);
  p.staminaDelay = PL.stamina.regenDelayTicks;
}

function footFor(p, ux, uz) {
  return Math.sin(p.yaw) * uz - Math.cos(p.yaw) * ux > 0 ? 'L' : 'R';
}

// ── 이동 목표 (7단계가 쓴다) ────────────────────────────────────────────────────

function drive(match, p, scale, turnScale) {
  const pl = match.core.pl[p.id];
  const s = stickOf(p);
  p.moveX = s.m > 0 ? s.x / s.m : 0;
  p.moveZ = s.m > 0 ? s.z / s.m : 0;
  const run = s.m >= IN.walkThreshold;
  const sprint = run && p.cmd.sprint && !p.exhausted && p.stamina > 0;
  p.sprinting = sprint;
  let speed = 0;
  if (s.m > 0) {
    if (!run) speed = PL.speed.walk;
    else if (sprint) speed = p.d.sprintSpeed * (p.hasBall ? PL.speed.ballSprintScale : 1);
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
  if (p.hasBall && sprint && p.cutback <= 0 && s.m > 0 && p.speed > p.d.runSpeed * 0.9) {
    const dv = Math.abs(wrapAngle(yawOf(s.x, s.z) - yawOf(p.vx, p.vz)));
    if (dv > PL.turn.cutbackAngle) {
      p.cutback = PL.turn.cutbackTicks;
      match.ball.exposed = Math.max(match.ball.exposed, DR.exposed.cutbackTicks);
      emit(match, 'cutback', { by: p.id, x: p.x, z: p.z });
    }
  }
  if (p.cutback > 0) { speed *= PL.turn.cutbackSpeedScale; turn = PL.turn.idle; }
  pl.turn = turn * turnScale;
  pl.alongYaw = p.hasBall && s.m > 0;
  if (s.m > 0) {
    pl.tvx = (s.x / s.m) * speed; pl.tvz = (s.z / s.m) * speed;
    pl.tyaw = yawOf(s.x, s.z);
  } else { pl.tvx = 0; pl.tvz = 0; pl.tyaw = p.yaw; }
  if (p.state === 'idle' || p.state === 'move') {
    const want = s.m > 0 || p.speed > 0.3 ? 'move' : 'idle';
    if (want !== p.state) setState(match, p, want);
  }
}

function hold(match, p) {
  const pl = match.core.pl[p.id];
  pl.tvx = 0; pl.tvz = 0; pl.tyaw = p.yaw; pl.alongYaw = false;
  p.moveX = 0; p.moveZ = 0; p.sprinting = false;
}

function setVel(p, ux, uz, speed) {
  p.vx = ux * speed; p.vz = uz * speed;
}

// ── 필살기 누름 ────────────────────────────────────────────────────────────────

function specialPress(match, p, wantUlt) {
  const sp = modsOf(match).specials;
  const kind = sp.specialKindFor(match, p, wantUlt);
  if (!kind) { emit(match, 'specialDenied', { by: p.id, kind: null, reason: 'none' }); return; }
  const xr = p.x * dirOf(p.team);
  if (kind === 'shot' && !wantUlt && p.hasBall && xr > BALANCE.special.shotZoneMinX && canAct(match, p)) {
    const can = sp.canUseSpecial(match, p, kind);
    if (can.ok) {
      setState(match, p, 'charge', { sub: 'special', act: { max: SPP.chargeMaxTicks, perfectFrom: 0, perfectTo: 0, over: 0, kind, requested: false } });
      return;
    }
  }
  sp.requestSpecial(match, p, kind, 0);
}

// ── 패스 (GDD 6.4) ─────────────────────────────────────────────────────────────

/** 받는 발밑에 arrive m/s 로 닿는 땅볼의 초속. passMax 는 그 선수의 최고. */
export function groundPassSpeed(match, d, arrive, passMax) {
  const pitch = pitchOf(match);
  const mu = pitch.ballFriction + PS.ground.dragDecel * (pitch.airDrag / BALANCE.ball.airDragStd);
  return clamp(Math.sqrt(arrive * arrive + 2 * mu * d), PS.ground.speedMin, passMax);
}

/** 로빙의 초속: (1 + c·k·d)·√(g·d / sin 2θ), 상한 lob.speedMax. */
export function lobPassSpeed(match, d, theta) {
  const pitch = pitchOf(match);
  const v = (1 + PS.lob.dragCompPerDist * pitch.airDrag * d) * Math.sqrt((pitch.gravity * d) / Math.sin(2 * theta));
  return Math.min(v, PS.lob.speedMax);
}

const PT = PS.target;
const CR = PS.cross;

function validPassTo(match, p) {
  const pt = p.cmd.passTo;
  if (Number.isInteger(pt) && pt >= 0 && pt < 10 && pt !== p.id && match.players[pt].team === p.team && match.players[pt].state !== 'out') return match.players[pt];
  return null;
}

function nearestOppDist(match, team, x, z) {
  let best = Infinity;
  for (const o of match.players) {
    if (o.team === team || o.state === 'out') continue;
    const d = Math.hypot(o.x - x, o.z - z);
    if (d < best) best = d;
  }
  return best;
}

/**
 * 패스 길의 위험 (GAMEPLAY_SPEC §3.1): 1 = 상대가 길(p → (tx,tz)) 옆 laneHalfWidth 안 · 0.8·거리 앞, 0.5 = 상대가 공보다 먼저 길에 닿는다, 0 = 빔.
 * ballSpeed 는 공의 대략 평균 빠르기.
 */
function laneRisk(match, p, tx, tz, ballSpeed) {
  const dx = tx - p.x; const dz = tz - p.z;
  const len = Math.hypot(dx, dz) || 1e-6;
  const ux = dx / len; const uz = dz / len;
  let risk = 0;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    const along = rx * ux + rz * uz;
    if (along <= 0.3 || along >= len) continue;
    const lat = Math.abs(rx * uz - rz * ux);
    if (lat <= PT.laneHalfWidth && along <= len * 0.8) return 1;
    const tBall = along / Math.max(1, ballSpeed);
    const tOpp = Math.max(0, lat - PL.radius * 2) / PT.oppRunSpeed;
    if (tOpp < tBall - 0.1) risk = 0.5;
  }
  return risk;
}

/**
 * 받는 선수 고르기 (사람, GAMEPLAY_SPEC §3.1). AI 는 cmd.passTo 를 쓴다. o = { cone, coneMax, minDist, maxDist, air } (없으면 pass.target).
 * 스틱(중립이면 몸 방향)에서 coneMax 를 넘는 동료는 고르지 않는다. 스틱 ±snapAngle 안의 동료가 있으면 그중 각이 가장 작은 선수.
 * 아니면 각 · 거리 · 길 위험 · 붙은 상대의 점수가 가장 낮은 선수. 우리 골키퍼는 우리 진영의 뚜렷한 백패스만. 없으면 null (빈 곳 패스).
 */
function pickReceiver(match, p, o) {
  const forced = validPassTo(match, p);
  if (forced) return forced;
  const a = (o && o.aim) || aimDir(p);
  const ay = yawOf(a.x, a.z);
  const cone = o && o.cone !== undefined ? o.cone : PT.cone;
  const coneMax = o && o.coneMax !== undefined ? o.coneMax : PT.coneMax;
  const minD = o && o.minDist !== undefined ? o.minDist : PT.minDist;
  const maxD = o && o.maxDist !== undefined ? o.maxDist : PT.maxDist;
  const laneW = o && o.air ? PT.laneWeightAir : PT.laneWeight;
  const ownHalf = p.x * dirOf(p.team) < 0;
  let best = null; let bestScore = Infinity;
  let snapAng = Infinity; let ns = 0;
  let gk = null; let gkScore = Infinity;
  let inCone = false;
  for (const q of match.players) {
    if (q.team !== p.team || q.id === p.id || q.state === 'out') continue;
    const d0 = Math.hypot(q.x - p.x, q.z - p.z);
    if (d0 < minD || d0 > maxD) continue;
    const lead = Math.min(PT.leadMaxSec, d0 / 12);
    const px = q.x + q.vx * lead; const pz = q.z + q.vz * lead;
    const ang = Math.abs(wrapAngle(yawOf(px - p.x, pz - p.z) - ay));
    if (ang > coneMax) continue;
    const d = Math.hypot(px - p.x, pz - p.z);
    const mark = Math.max(0, (PT.markRadius - nearestOppDist(match, p.team, px, pz)) / PT.markRadius);
    const score = PT.angleWeight * Math.min(ang, cone) / cone + PT.outerWeight * Math.max(0, ang - cone) / cone
      + PT.distWeight * d + laneW * laneRisk(match, p, px, pz, 14) + PT.markWeight * mark;
    if (q.isGK) {
      if (ang <= PT.gkBackCone && ownHalf) { gk = q; gkScore = score; }
      continue;
    }
    if (ang <= cone) inCone = true;
    if (ang <= PT.snapAngle) { SNAP_Q[ns] = q; SNAP_A[ns] = ang; SNAP_D[ns] = d; ns++; if (ang < snapAng) snapAng = ang; }
    if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && q.id < best.id)) { best = q; bestScore = score; }
  }
  // 스틱에서 snapAngle 안: 가장 작은 각에서 snapTie 안의 동료들 가운데 가장 가까운 선수 (한 줄에 선 두 동료면 앞의 동료 — 키보드 8방향으로는 몇 도를 가를 수 없다)
  if (ns) {
    let snap = null; let sd = Infinity;
    for (let k = 0; k < ns; k++) {
      if (SNAP_A[k] > snapAng + PT.snapTie) continue;
      if (SNAP_D[k] < sd - 1e-9 || (Math.abs(SNAP_D[k] - sd) <= 1e-9 && SNAP_Q[k].id < snap.id)) { snap = SNAP_Q[k]; sd = SNAP_D[k]; }
    }
    return snap;
  }
  if (gk && !inCone && gkScore < bestScore) return gk;
  return best;
}

function laneBlocked(match, p, tx, tz, halfWidth, maxAlong) {
  const dx = tx - p.x; const dz = tz - p.z;
  const len = Math.hypot(dx, dz) || 1e-6;
  const ux = dx / len; const uz = dz / len;
  const lim = Math.min(len, maxAlong);
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    const along = rx * ux + rz * uz;
    if (along < 0 || along > lim) continue;
    if (Math.abs(rx * uz - rz * ux) <= halfWidth) return true;
  }
  return false;
}

function spaceAhead(match, q) {
  const d = dirOf(q.team);
  for (const o of match.players) {
    if (o.team === q.team || o.state === 'out') continue;
    const ahead = (o.x - q.x) * d;
    if (ahead > 0 && ahead < PS.auto.throughSpace && Math.abs(o.z - q.z) < PS.auto.throughSpace * 0.6) return false;
  }
  return true;
}

function passKind(match, p, q, holdTicks) {
  if (!q) return holdTicks >= IN.passHoldTicks ? 'through' : 'ground';
  if (holdTicks < IN.passHoldTicks) return 'ground';
  const d = Math.hypot(q.x - p.x, q.z - p.z);
  const lob = (laneBlocked(match, p, q.x, q.z, PS.auto.laneHalfWidth, 99) || d >= PS.auto.lobDistance) && d >= PS.lob.minDist;
  if (lob) return 'lob';
  // 스루(받는 선수 앞 빈 곳으로 앞세운 공)는 앞으로 주는 패스만 — 뒤 · 옆의 동료에게 길게 누르면 그 발밑으로 강한 패스 (되돌리기 · 백패스)
  if ((q.x - p.x) * dirOf(p.team) >= PS.through.minForward && spaceAhead(match, q)) return 'through';
  return 'firm';
}

// ── 크로스 (GAMEPLAY_SPEC §3.3 · 3.5) ──────────────────────────────────────────

/** 상대 진영 측면(크로스 구역)인가. 팀 좌표 x′ = x·dir. */
function inCrossZone(p) {
  return p.x * dirOf(p.team) >= CR.zone.minX && Math.abs(p.z) >= CR.zone.minAbsZ;
}

function inBoxArea(q) {
  return q.x * dirOf(q.team) >= CR.boxReceiver.minX && Math.abs(q.z) <= CR.boxReceiver.maxAbsZ;
}

/** 팀 좌표(x′, z′; z′ 는 차는 쪽이 +)의 점 → 월드. */
function crossPoint(p, xp, zs) {
  const dir = dirOf(p.team);
  const side = p.z >= 0 ? 1 : -1;
  return { x: xp * dir, z: zs * side };
}

/**
 * 길게 누른 패스가 크로스인가 (§3.3 의 1번). 맞으면 { q, zone, tx, tz } (q = 상자 안의 받는 동료 또는 null), 아니면 null.
 * AI(passTo)는 받는 동료가 상자 안일 때만. 사람은 스틱이 상자 가운데 쪽 ±aimCone 이거나 고른 동료가 상자 안일 때 —
 * 단 스틱이 상자 밖 동료를 똑바로(±snapAngle) 가리키면 그 동료에게 보통 긴 패스.
 */
function crossPlan(match, p, aim) {
  if (!inCrossZone(p)) return null;
  const forced = validPassTo(match, p);
  const q = forced || pickReceiver(match, p, { air: true, aim });
  const qIn = q && !q.isGK && inBoxArea(q);
  if (forced) return qIn ? { q } : null;
  const a = aim || aimDir(p);
  const c = crossPoint(p, CR.boxCentre.x, CR.boxCentre.z);
  const toBox = yawOf(c.x - p.x, c.z - p.z);
  const off = wrapAngle(yawOf(a.x, a.z) - toBox);
  if (!qIn) {
    if (Math.abs(off) > CR.aimCone) return null;
    if (q && Math.abs(wrapAngle(yawOf(q.x - p.x, q.z - p.z) - yawOf(a.x, a.z))) <= PT.snapAngle) return null;
  }
  return { q: qIn ? q : null, off };
}

/** 받는 동료가 없을 때의 떨어지는 구역: 스틱 (상자 가운데 방향 기준 골라인 쪽 = 가까운 골대, 반대 = 페널티 지점), 중립이면 빈 구역. */
function crossZone(match, p, off, aim) {
  const T = CR.targets;
  if (aim ? aim.stick : stickOf(p).m >= IN.aimNeutral) {
    // 골라인 쪽(+x′)으로 돈 각을 +로: 팀 좌표에서 x′ 축 쪽 회전
    const dir = dirOf(p.team);
    const side = p.z >= 0 ? 1 : -1;
    const toGoalLine = -off * dir * side;   // off 는 월드 회전(yaw), 팀 · 쪽에 맞춰 부호를 바꾼다
    if (toGoalLine > CR.zoneSplit) return 'near';
    if (toGoalLine < -CR.zoneSplit) return 'spot';
    return 'far';
  }
  let best = 'far'; let bestGap = -1;
  for (const k of ['near', 'far', 'spot']) {
    const t = crossPoint(p, T[k].x, T[k].z);
    let mate = false;
    for (const q of match.players) if (q.team === p.team && q.id !== p.id && !q.isGK && q.state !== 'out' && Math.hypot(q.x - t.x, q.z - t.z) <= CR.autoMateRadius) { mate = true; break; }
    if (!mate) continue;
    const gap = nearestOppDist(match, p.team, t.x, t.z);
    if (gap > bestGap) { best = k; bestGap = gap; }
  }
  return best;
}

function clampCross(p, x, z) {
  const dir = dirOf(p.team);
  const xp = clamp(x * dir, CR.clamp.minX, CR.clamp.maxX);
  return { x: xp * dir, z: clamp(z, -CR.clamp.maxAbsZ, CR.clamp.maxAbsZ) };
}

/** 점 (x, z) 에 상대(골키퍼 포함)가 머리를 대는 가장 이른 시간(초). */
function oppReachTime(match, team, x, z) {
  const P = CR.pick;
  let best = Infinity;
  for (const o of match.players) {
    if (o.team === team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    const reach = o.isGK ? P.gkReach : P.headReach;
    const t = Math.max(0, Math.hypot(o.x - x, o.z - z) - reach) / Math.max(1, o.d.runSpeed);
    if (t < best) best = t;
  }
  return best;
}

const CROSS_ZONES = ['near', 'far', 'spot'];

/**
 * 크로스의 떨어지는 점 (차는 틱의 계산). 받는 동료가 있으면 그의 달리는 자리(사람이 조종을 넘겨받으면 거의 멈추므로 짧은 앞섬)와
 * 세 구역 가운데 "동료가 공보다 먼저, 상대보다 먼저" 닿는 여유가 가장 큰 곳 (§3.5 의 1번에 수비를 넣었다).
 */
function crossTarget(match, p, a) {
  const b = match.ball;
  if (a.to >= 0) {
    const q = match.players[a.to];
    const P = CR.pick;
    const d = Math.hypot(q.x - b.x, q.z - b.z);
    const T = clamp(CR.flight.base + CR.flight.perM * d, CR.flight.min, CR.flight.max) * Math.sqrt(BALANCE.ball.gravityStd / Math.max(1, pitchOf(match).gravity));
    // 사람이 찬 크로스는 반자동 · 자동 · 수련에서 받는 동료에게 조종이 넘어간다 — 사람은 달리던 길을 이어 가지 않는다
    const handed = p.ctrl >= 0 && modeOf(match) !== 'manual';
    const lead = handed ? Math.min(T, P.handedLeadSec) : Math.min(T, CR.receiverLeadSec) * 0.9;
    const react = handed ? P.handedReactSec : 0;
    const vq = Math.max(1, q.d.runSpeed);
    let bx = 0; let bz = 0; let bestS = -Infinity;
    for (let k = -1; k < CROSS_ZONES.length; k++) {
      let c;
      if (k < 0) c = clampCross(p, q.x + q.vx * lead, q.z + q.vz * lead);
      else { const t = CR.targets[CROSS_ZONES[k]]; const w = crossPoint(p, t.x, t.z); c = clampCross(p, w.x, w.z); }
      const dq = Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - P.headReach);
      if (handed && dq > CR.arm.maxStep + P.headReach) continue;     // 넘겨받은 사람은 준비(3 m)로만 다가간다
      const tq = dq / vq + react;
      const td = oppReachTime(match, p.team, c.x, c.z);
      const sc = Math.min(T - tq + P.ballSlack, td - tq) + (k < 0 ? P.runBonus : 0);
      if (sc > bestS + 1e-9) { bestS = sc; bx = c.x; bz = c.z; }
    }
    if (bestS > -Infinity) return { x: bx, z: bz };
    return clampCross(p, q.x + q.vx * lead, q.z + q.vz * lead);
  }
  const t = CR.targets[a.zone] || CR.targets.far;
  const w = crossPoint(p, t.x, t.z);
  return clampCross(p, w.x, w.z);
}

const SIM = { x: 0, y: 0, z: 0 };
const LAUNCH = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };

/**
 * 크로스의 발사 (§3.5): 머리 높이(arriveHeight)로 (tx,tz) 에 T 초에 닿는 속도를 공기 저항 · 감기 그대로 두 번 고쳐 푼다(난수 없음),
 * 빠르기 상한, 그 뒤 패스 스탯 · 압박 · 돌아섬의 방향 오차와 높이 오차(rng.sim).
 */
function releaseCross(match, p) {
  const b = match.ball;
  const a = p.act;
  const pitch = pitchOf(match);
  const g = pitch.gravity; const k = pitch.airDrag;
  const t = crossTarget(match, p, a);
  const hStar = CR.arriveHeight;
  const d = Math.max(1, Math.hypot(t.x - b.x, t.z - b.z));
  // 비행 시간: 거리로 정하고 중력이 낮으면 √(기준/g) 배 (같은 높이의 둥실 뜬 공 — 달 경기장)
  const gScale = Math.sqrt(BALANCE.ball.gravityStd / Math.max(1, g));
  let T = clamp(CR.flight.base + CR.flight.perM * d, CR.flight.min, CR.flight.max) * gScale;
  const Tmax = (CR.flight.max + CR.lift.extraMax) * gScale;
  const y0 = Math.max(b.y, ballRadius(b));
  // 감기: 공이 상대 골문(+x′) 쪽으로 휘게 (안쪽으로 감기는 크로스)
  const dir = dirOf(p.team);
  const vzSign = Math.sign(t.z - b.z) || -Math.sign(b.z) || 1;
  const wy = CR.curl * Math.sign(dir * vzSign);
  // 앞을 막은 상대(옆 lift.lateral 안, 0.5 m < 앞 < 거리 − lift.endGap): 공이 그의 헤딩 닿는 원(aerial.reach × lift.reachScale)에 들어가는
  // 자리 sb 에서 lift.height 위가 될 때까지 비행 시간을 늘린다 (로빙의 clearStep 과 같은 생각). 들어가는 자리가 minEnter 보다 가까우면(코앞의
  // 수비) 넘길 수 없으니 그대로 찬다.
  const ux0 = (t.x - b.x) / d; const uz0 = (t.z - b.z) / d;
  const R = AE.reach * CR.lift.reachScale;
  let sb = Infinity;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out' || o.state === 'down' || o.state === 'getup') continue;
    const rx = o.x - b.x; const rz = o.z - b.z;
    const along = rx * ux0 + rz * uz0;
    if (along <= 0.5 || along >= d - CR.lift.endGap) continue;
    const lat = Math.abs(rx * uz0 - rz * ux0);
    if (lat > CR.lift.lateral) continue;
    const sIn = along - Math.sqrt(Math.max(0, R * R - lat * lat));
    if (sIn < sb) sb = sIn;
  }
  if (sb < CR.lift.minEnter) sb = Infinity;
  let vx = 0; let vy = 0; let vz = 0; let ticks = 0;
  for (let lift = 0; lift <= CR.lift.maxSteps; lift++) {
    ticks = Math.round(T * 60);
    let aimX = t.x; let aimZ = t.z;
    vy = (hStar - y0 + 0.5 * g * T * T) / T;
    for (let i = 0; i <= CR.solveIters; i++) {
      const dx = aimX - b.x; const dz = aimZ - b.z;
      const dd = Math.max(0.5, Math.hypot(dx, dz));
      const vh = k * dd < 1e-4 ? dd / T : (Math.exp(k * dd) - 1) / (k * T);
      vx = (dx / dd) * vh; vz = (dz / dd) * vh;
      if (i === CR.solveIters) break;
      LAUNCH.x = b.x; LAUNCH.y = y0; LAUNCH.z = b.z; LAUNCH.vx = vx; LAUNCH.vy = vy; LAUNCH.vz = vz; LAUNCH.wx = 0; LAUNCH.wy = wy; LAUNCH.wz = 0;
      simulateLaunch(match, LAUNCH, ticks, SIM);
      aimX += t.x - SIM.x; aimZ += t.z - SIM.z;
      vy -= (SIM.y - hStar) / T;
    }
    if (sb === Infinity || T >= Tmax - 1e-6) break;
    const tb = sb / Math.max(1, Math.hypot(vx, vz));
    if (y0 + vy * tb - 0.5 * g * tb * tb >= CR.lift.height) break;
    T = Math.min(Tmax, T + CR.lift.step * gScale);
  }
  let sp = Math.hypot(vx, vy, vz);
  if (sp > CR.speedMax) { const s = CR.speedMax / sp; vx *= s; vy *= s; vz *= s; sp = CR.speedMax; }
  // 오차
  const E = CR.error;
  let sd = (10 - p.stats.pass) * E.perStat;
  if (opponentNear(match, p, PS.error.pressureRadius)) sd += E.pressure;
  if (Math.abs(wrapAngle(yawOf(vx, vz) - p.yaw)) > Math.PI / 2) sd += E.turned;
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).passError;
  const err = gauss(match.rng.sim) * sd;
  const vyErr = gauss(match.rng.sim) * E.heightSd / T;
  const hz = Math.hypot(vx, vz);
  const ang = yawOf(vx, vz) + err;
  const ux = Math.sin(ang); const uz = Math.cos(ang);
  const foot = footFor(p, ux, uz);
  a.foot = foot; a.tx = t.x; a.tz = t.z;
  ballKick(match, p, { x: ux * hz, y: vy + vyErr, z: uz * hz }, { x: 0, y: wy, z: 0 }, { kind: 'lob', foot, cls: 'kick_pass', mag: null });
  b.pass = { from: p.id, to: a.to, kind: 'cross', tick: match.simTick, oneTouch: false, tx: t.x, tz: t.z, ty: hStar, arrive: match.simTick + ticks };
  emit(match, 'pass', { by: p.id, to: a.to, kind: 'cross', x: b.x, y: b.y, z: b.z, tx: t.x, tz: t.z, speed: Math.hypot(b.vx, b.vy, b.vz), oneTouch: false });
  match.teams[p.team].stats.passes += 1;
  p.rec.passes += 1;
  onHumanPass(match, p, a.to >= 0 ? match.players[a.to] : null, t.x, t.z);
}

/**
 * 패스의 계획 (사람 · AI 같은 길): { q, kind, cross, zone } — 길게 누름은 크로스 → 로빙 → 스루 → 강한 패스 (§3.3), 짧게 누름은 땅볼.
 * 받는 동료가 없으면 스틱 쪽 빈 곳(짧게 = 땅볼, 길게 = 스루).
 */
function planPass(match, p, holdTicks) {
  // 조준은 이 틱의 스틱, 중립이면 누르는 동안(또는 aimLatchTicks) 마지막으로 민 스틱 — 방향키를 J 와 함께 놓아도 받는 선수 · 종류 · 크로스 구역이 그대로
  const aim = aimLatched(match, p, holdTicks + 1);
  if (holdTicks >= IN.passHoldTicks) {
    const c = crossPlan(match, p, aim);
    if (c) return { q: c.q, kind: 'lob', cross: true, zone: c.q ? '' : crossZone(match, p, c.off, aim), aim };
  }
  const q = pickReceiver(match, p, { aim });
  return { q, kind: passKind(match, p, q, holdTicks), cross: false, zone: '', aim };
}

function passAct(p, plan, contact, oneTouch) {
  const a = plan.aim || aimDir(p);
  const q = plan.q;
  const far = plan.kind === 'through' || plan.kind === 'lob' ? PS.space.longDist : PS.space.shortDist;
  const act = { foot: 'R', contact, done: false, charge: 0, perfect: false, to: q ? q.id : -1, tx: q ? q.x : p.x + a.x * far, ty: 0, tz: q ? q.z : p.z + a.z * far, ax: a.x, az: a.z };
  if (plan.cross) { act.cross = true; act.zone = plan.zone; }
  if (oneTouch) act.oneTouch = true;
  return act;
}

function startPass(match, p, holdTicks) {
  const plan = planPass(match, p, holdTicks);
  setState(match, p, 'kick', { sub: plan.kind, len: PS.startupTicks + PS.recoveryTicks, act: passAct(p, plan, PS.startupTicks, false) });
}

function passError(match, p, ux, uz, kind, oneTouch) {
  const E = PS.error;
  let sd = (10 - p.stats.pass) * E.perStat;
  if (oneTouch) sd += PS.oneTouch.errorAdd;
  if (opponentNear(match, p, E.pressureRadius)) sd += E.pressure;
  if (Math.abs(wrapAngle(yawOf(ux, uz) - p.yaw)) > Math.PI / 2) sd += E.turned;
  if (kind === 'lob') sd *= E.lobScale;
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).passError;
  return gauss(match.rng.sim) * sd;
}

/**
 * 로빙의 각 (§3.4): 기본(38°, 길이 비고 멀면 30°)에서 시작해 길 위 가장 가까운 상대 위로 clearHeight 를 넘을 때까지 clearStep 씩 (최대 angleMax).
 */
function lobAngle(match, p, b, tx, tz, d) {
  const LB = PS.lob;
  const pitch = pitchOf(match);
  const clear = !laneBlocked(match, p, tx, tz, PS.auto.laneHalfWidth, 99);
  let theta = d >= LB.flatFromDist && clear ? LB.angleMin : LB.angle;
  const ux = (tx - b.x) / d; const uz = (tz - b.z) / d;
  let sb = Infinity;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - b.x; const rz = o.z - b.z;
    const along = rx * ux + rz * uz;
    if (along <= 0.5 || along >= d - LB.blockerEndGap) continue;
    if (Math.abs(rx * uz - rz * ux) > LB.blockerLateral) continue;
    if (along < sb) sb = along;
  }
  if (sb === Infinity) return theta;
  const y0 = Math.max(b.y, ballRadius(b));
  const g = pitch.gravity; const k = pitch.airDrag;
  for (let i = 0; i < 12 && theta < LB.angleMax; i++) {
    const v = lobPassSpeed(match, d, theta);
    const c = Math.cos(theta);
    const y = y0 + sb * Math.tan(theta) - (g * sb * sb) / (2 * v * v * c * c) * (1 + 0.3 * k * sb);
    if (y >= LB.clearHeight) break;
    theta = Math.min(LB.angleMax, theta + LB.clearStep);
  }
  return theta;
}

function releasePass(match, p) {
  const b = match.ball;
  const a = p.act;
  if (a.cross) return releaseCross(match, p);
  const kind = p.sub;
  const q = a.to >= 0 ? match.players[a.to] : null;
  const pitch = pitchOf(match);
  let tx; let tz; let v0; let vy = 0; let spin = null;
  if (!q) {
    // 빈 곳 패스 (§3.2): 짧게 = 스틱 쪽 shortDist 땅볼, 길게 = longDist 스루
    const SPc = PS.space;
    const dir = Number.isFinite(a.ax) ? { x: a.ax, z: a.az } : aimDir(p);   // 누를 때 정한 조준 (찰 때의 스틱이 아니라)
    const long = kind === 'through' || kind === 'lob' || kind === 'firm';
    const far = long ? SPc.longDist : SPc.shortDist;
    tx = clamp(b.x + dir.x * far, -L + SPc.edgeMargin, L - SPc.edgeMargin);
    tz = clamp(b.z + dir.z * far, -F.halfWidth + 1.5, F.halfWidth - 1.5);
    const d = Math.max(1, Math.hypot(tx - b.x, tz - b.z));
    v0 = groundPassSpeed(match, d, long ? SPc.longArrive : SPc.shortArrive, p.d.passMax);
  } else if (kind === 'lob') {
    let d = Math.hypot(q.x - b.x, q.z - b.z);
    const theta = lobAngle(match, p, b, q.x, q.z, Math.max(d, 1));
    v0 = lobPassSpeed(match, d, theta);
    const T = (2 * v0 * Math.sin(theta)) / pitch.gravity;
    tx = q.x + q.vx * T * PS.lob.leadFactor; tz = q.z + q.vz * T * PS.lob.leadFactor;
    d = Math.hypot(tx - b.x, tz - b.z);
    v0 = lobPassSpeed(match, Math.max(d, 1), theta);
    vy = v0 * Math.sin(theta);
    v0 *= Math.cos(theta);
    a.ty = theta;
  } else {
    const arrive = kind === 'through' ? PS.through.arriveSpeed : kind === 'firm' ? PS.ground.firmArriveSpeed : PS.ground.arriveSpeed;
    const lead = kind === 'through' ? PS.through.leadFactor : PS.ground.leadFactor;
    let d = Math.hypot(q.x - b.x, q.z - b.z);
    v0 = groundPassSpeed(match, d, arrive, p.d.passMax);
    const T = d / Math.max(1, (v0 + arrive) / 2);
    tx = q.x + q.vx * T * lead; tz = q.z + q.vz * T * lead;
    if (kind === 'through') {
      // 앞 공간: 받는 선수가 앞쪽으로 달리면 그 달리는 쪽으로, 아니면 상대 골문 쪽으로 (스루는 앞으로 주는 패스만 — passKind)
      const dir = dirOf(p.team);
      const sp = Math.hypot(q.vx, q.vz);
      if (sp > PS.through.runMinSpeed && (q.vx * dir) / sp >= PS.through.runMinDot) { tx += (q.vx / sp) * p.d.throughLead; tz += (q.vz / sp) * p.d.throughLead; }
      else tx += dir * p.d.throughLead;
    }
    tx = clamp(tx, -L + 0.5, L - 0.5); tz = clamp(tz, -F.halfWidth + 0.5, F.halfWidth - 0.5);
    d = Math.hypot(tx - b.x, tz - b.z);
    v0 = groundPassSpeed(match, d, arrive, p.d.passMax);
  }
  let ux = tx - b.x; let uz = tz - b.z;
  const len = Math.hypot(ux, uz) || 1;
  ux /= len; uz /= len;
  const oneTouch = !!a.oneTouch;
  // 원터치는 ×1.1 (GDD 6.4). 로빙은 속도를 키우면 겨냥점을 21% 넘기므로 땅볼 계열에만 곱한다.
  if (oneTouch && kind !== 'lob') v0 *= PS.oneTouch.speedScale;
  const err = passError(match, p, ux, uz, kind, oneTouch);
  const ang = yawOf(ux, uz) + err;
  ux = Math.sin(ang); uz = Math.cos(ang);
  if (kind === 'lob') spin = { x: -uz * PS.lob.backspin, y: 0, z: ux * PS.lob.backspin };
  const foot = footFor(p, ux, uz);
  a.foot = foot; a.tx = tx; a.tz = tz;
  ballKick(match, p, { x: ux * v0, y: vy, z: uz * v0 }, spin, { kind, foot, cls: 'kick_pass', mag: null });
  b.pass = { from: p.id, to: a.to, kind, tick: match.simTick, oneTouch };
  emit(match, 'pass', { by: p.id, to: a.to, kind, x: b.x, y: b.y, z: b.z, tx, tz, speed: Math.hypot(b.vx, b.vy, b.vz), oneTouch });
  match.teams[p.team].stats.passes += 1;
  p.rec.passes += 1;
  onHumanPass(match, p, q, tx, tz);
}

// ── 슛 (GDD 6.5 · 6.6) ─────────────────────────────────────────────────────────

/** 충전 c 의 슛을 거리 d 의 골문에 보낼 때의 { v, h, theta, T } (그 경기장의 g · k 로 푼 발사각). */
export function solveShot(match, d, c, shotMax, perfect = false, over = false) {
  let v = SH.speedMin + (shotMax - SH.speedMin) * Math.pow(c, SH.curveExp);
  if (perfect) v *= SH.perfectSpeedScale;
  let h = SH.height.min + SH.height.range * Math.pow(c, SH.height.exp);
  if (over) h += SH.overHeightAdd;
  const theta = launchAngle(match, d, h, v, SH.elevation.maxBase + SH.elevation.maxPerCharge * c);
  const k = pitchOf(match).airDrag;
  const T = k * d < 1e-4 ? d / v : (Math.exp(k * d) - 1) / (k * v);
  return { v, h, theta, T };
}

function launchAngle(match, d, h, v, maxAngle) {
  const pitch = pitchOf(match);
  const k = pitch.airDrag;
  const dd = Math.max(d, 0.5);
  const T = k * dd < 1e-4 ? dd / v : (Math.exp(k * dd) - 1) / (k * v);
  const r = BALANCE.ball.radius;
  return clamp(Math.atan((h - r) / dd + (SH.elevation.gravityComp * pitch.gravity * T * T) / (2 * dd)), SH.elevation.min, maxAngle);
}

function opponentGK(match, p) {
  return match.players[(1 - p.team) * 5];
}

/** 겨냥점: 골문을 100° 안쪽으로 보고 30 m 안이면 골문, 아니면 보는 방향 (걷어내기). */
function shotAim(match, p, anyFacing = false) {
  const gx = attackGoalX(p);
  const toGoal = yawOf(gx - p.x, -p.z);
  const facing = anyFacing || Math.abs(wrapAngle(toGoal - p.yaw)) <= SH.aim.facingLimit;
  const dist = Math.hypot(gx - p.x, p.z);
  if (facing && dist <= SH.aim.maxAssistDist) {
    const s = stickOf(p);
    let tz;
    if (s.m >= IN.aimNeutral) tz = clamp(s.z / Math.max(s.m, 1e-6) * Math.min(1, s.m), -1, 1) * SH.aim.goalHalf;
    else {
      const gk = opponentGK(match, p);
      const side = gk.z > 0.05 ? -1 : gk.z < -0.05 ? 1 : (p.z >= 0 ? -1 : 1);
      tz = side * SH.aim.autoSide;
    }
    return { goal: true, tx: gx, tz };
  }
  return { goal: false, tx: p.x + Math.sin(p.yaw) * 20, tz: p.z + Math.cos(p.yaw) * 20 };
}

function startShotCharge(match, p) {
  setState(match, p, 'charge', { sub: 'shot', act: { max: SH.chargeMaxTicks, perfectFrom: SH.perfectFrom, perfectTo: SH.perfectTo, over: SH.overchargeTicks, kind: null } });
  emit(match, 'shotCharged', { by: p.id, stage: 'start' });
}

function startShotKick(match, p, holdTicks, auto, oneTouch = false) {
  const t = Math.max(holdTicks, SH.tapTicks);
  const c = Math.min(1, t / SH.chargeMaxTicks);
  const perfect = holdTicks >= SH.perfectFrom && holdTicks <= SH.perfectTo;
  const over = auto || holdTicks > SH.overchargeTicks;
  const aim = shotAim(match, p);
  const xr = p.x * dirOf(p.team);
  const sub = !aim.goal && xr < 0 ? 'clear' : 'shot';
  const contact = oneTouch ? 1 : SH.startupTicks;
  setState(match, p, 'kick', { sub, len: contact + SH.recoveryTicks, act: { foot: 'R', contact, done: false, charge: c, perfect, over, to: -1, tx: aim.tx, ty: 0, tz: aim.tz, goal: aim.goal, oneTouch } });
}

/** debugScenario({type:'shot'}): 공을 가진 p 가 charge(0…1) 만큼 모은 슛을 지금 찬다. */
export function forceShot(match, p, charge) {
  if (!p.hasBall || match.ball.mode !== 'owned') return false;
  startShotKick(match, p, Math.round(clamp(charge, 0, 1) * SH.chargeMaxTicks), false);
  return true;
}

function shotError(match, p, ux, uz, perfect, over, scale) {
  const E = SH.error;
  let sd = (10 - p.stats.shot) * E.perStat;
  if (p.sprinting) sd += E.sprint;
  if (opponentNear(match, p, E.pressureRadius)) sd += E.pressure;
  if (Math.abs(wrapAngle(yawOf(ux, uz) - p.yaw)) > Math.PI / 3) sd += E.offBalance;
  if (perfect) sd *= SH.perfectErrorScale;
  if (over) sd *= SH.overErrorScale;
  sd *= scale;
  if (isAiControlled(match, p)) {
    // GAMEPLAY_SPEC §5.3: AI 의 오차는 골문에서 aiErrFrom m 를 넘는 m 마다 aiErrPerM 씩 커진다 (먼 슛이 거의 다 골문으로 가지 않게)
    const S = BALANCE.ai.utility.shoot;
    const dG = Math.hypot(attackGoalX(p) - p.x, p.z);
    sd *= aiDiff(match, p).aimError * (1 + S.aiErrPerM * Math.max(0, dG - S.aiErrFrom));
  }
  return { h: gauss(match.rng.sim) * sd, v: gauss(match.rng.sim) * sd * E.verticalScale };
}

const PRED = { x: 0, y: 0, z: 0 };

function finishShot(match, p, kind, c, perfect, over, v, tx, ty, tz) {
  const b = match.ball;
  const dist = Math.hypot(tx - b.x, tz - b.z);
  const T = dist / Math.max(v * Math.cos(Math.atan2(b.vy, Math.hypot(b.vx, b.vz))), 1);
  predictBall(match, Math.ceil(T * 60) + 1, PRED);
  const gx = attackGoalX(p);
  const onTarget = Math.abs(PRED.x) >= L - 0.5 && Math.sign(PRED.x) === Math.sign(gx) && Math.abs(PRED.z) <= F.goal.halfWidth && PRED.y <= F.goal.height;
  b.shot = { by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, onTarget, tick: match.simTick, after: SH.aftertouch.ticks, curved: false };
  const st = match.teams[p.team].stats;
  st.shots += 1; p.rec.shots += 1;
  if (onTarget) { st.onTarget += 1; addKi(match, p, KI.shotOnTarget, 'shotOnTarget'); }
  emit(match, 'shot', { by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, x: b.x, y: b.y, z: b.z, tx, ty, tz, onTarget, dist });
}

function releaseShot(match, p) {
  const a = p.act;
  const b = match.ball;
  if (p.sub === 'clear') return releaseClear(match, p);
  let tx = a.tx; let tz = a.tz;
  if (a.goal) { const aim = shotAim(match, p); if (aim.goal) { tx = aim.tx; tz = aim.tz; } }
  let ux = tx - b.x; let uz = tz - b.z;
  const d = Math.hypot(ux, uz) || 1;
  ux /= d; uz /= d;
  const s = solveShot(match, d, a.charge, p.d.shotMax, a.perfect, a.over);
  const err = shotError(match, p, ux, uz, a.perfect, a.over, 1);
  const ang = yawOf(ux, uz) + err.h;
  const th = Math.max(0, s.theta + err.v);
  ux = Math.sin(ang); uz = Math.cos(ang);
  const hz = s.v * Math.cos(th);
  const foot = footFor(p, ux, uz);
  a.foot = foot;
  ballKick(match, p, { x: ux * hz, y: s.v * Math.sin(th), z: uz * hz }, null, { kind: 'shot', foot, cls: a.perfect ? 'kick_perfect' : 'kick_shot', mag: a.charge });
  finishShot(match, p, 'normal', a.charge, a.perfect, a.over, s.v, tx, s.h, tz);
}

function releaseClear(match, p) {
  const a = p.act;
  const C = AE.clearance;
  const ux = Math.sin(p.yaw); const uz = Math.cos(p.yaw);
  const v = Math.min(lobPassSpeed(match, C.distance, C.angle), PS.lob.speedMax);
  ballKick(match, p, { x: ux * v * Math.cos(C.angle), y: v * Math.sin(C.angle), z: uz * v * Math.cos(C.angle) }, null, { kind: 'clear', foot: 'R', cls: 'kick_shot', mag: a.charge });
}

/** 감아차기: 슛이 떠난 뒤 30틱 동안 스틱이 공에 회전을 더한다. */
function aftertouch(match, p) {
  const b = match.ball;
  const s = b.shot;
  if (!s || s.by !== p.id || b.mode !== 'free' || s.after <= 0) return;
  const st = stickOf(p);
  if (st.m < IN.aimNeutral) return;
  const sp = Math.hypot(b.vx, b.vz);
  if (sp < 1) return;
  const A = SH.aftertouch;
  const ux = b.vx / sp; const uz = b.vz / sp;
  const side = st.x * -uz + st.z * ux;
  const along = st.x * ux + st.z * uz;
  b.wy = clamp(b.wy - side * A.sidePerTick, -p.d.sideSpinMax, p.d.sideSpinMax);
  const topNow = b.wx * uz - b.wz * ux;
  const top = clamp(topNow + along * A.topPerTick, -A.topMax, A.topMax);
  b.wx += (top - topNow) * uz; b.wz -= (top - topNow) * ux;
  if (!s.curved && Math.abs(b.wy) >= 10) {
    s.curved = true;
    emit(match, 'curve', { by: p.id, side: b.wy < 0 ? 1 : -1, top: Math.round(top * 100) / 100 });
  }
}

// ── 발리 · 헤딩 (GDD 6.7, 첫 형태) ─────────────────────────────────────────────

const PATH = [];
// 누름에서 접촉까지 몸이 쓰는 틱 — "이상적인 접촉 틱" 보다 이만큼 먼저 누르면 정확 (GDD 6.7 의 줄어드는 고리).
// 계약과 다름: GDD 는 이상적인 틱의 정의만 있고 이 앞섬의 값이 없다. 창(20틱)의 가운데로 둔다.
const AERIAL_LEAD = Math.round(AE.windowTicks / 2);

/**
 * 20틱 안에 1.8 m 안을 지나가는 공중 공의 만나는 점 {t, x, y, z}. 없으면 null.
 * 만나는 점 = 높이가 맞는(0.4–2.5 m) 예측 자리 가운데 선수에게 수평으로 가장 가까운 틱 — 그 틱이 "이상적인 접촉 틱" 이다.
 */
function aerialMeet(match, p) {
  const b = match.ball;
  if (b.mode !== 'free' || b.grounded || b.y < AE.minBallY) return null;
  const n = predictPath(match, AE.windowTicks, 1, PATH);
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = PATH[k];
    if (q.t < 2 || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d <= AE.reach && d < bestD - 1e-6) { best = q; bestD = d; }
  }
  return best ? { t: best.t, x: best.x, y: best.y, z: best.z } : null;
}

/** 이상적인 접촉 틱 t 에 대해 지금 누른 것이 정확한가 (±perfectTicks). */
export function aerialTiming(t) {
  return Math.abs(t - AERIAL_LEAD) <= AE.timing.perfectTicks ? 'perfect' : 'sloppy';
}

// ── 크로스 받을 준비 (GAMEPLAY_SPEC §3.6) ──────────────────────────────────────
// 날아오는 동료의 크로스가 arm.windowTicks 안에 arm.radius 안(높이 0.4–2.5 m)을 지나면 A · B 를 미리 눌러 "준비" 한다.
// 준비한 선수는 만나는 자리 쪽으로 최대 arm.maxStep m 다가가고, 만나는 자리(aerialMeet)가 생기는 틱에 헤딩 · 발리로 들어간다.
// 타이밍: 누른 틱이 이상적인 앞섬(AERIAL_LEAD) ±perfectTicks 면 'perfect', 아니면 'ok'.

const ARM = CR.arm;
const ARM_PATH = [];
const ARM_KEY = { match: null, tick: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, n: 0 };

/** 이번 틱 공의 예측 경로(arm.windowTicks, 1틱마다) — 같은 틱 · 같은 공이면 다시 쓴다 (상태에 매이지 않는 임시 값). */
function armPath(match) {
  const b = match.ball;
  const k = ARM_KEY;
  if (k.match === match && k.tick === match.simTick && k.x === b.x && k.y === b.y && k.z === b.z && k.vx === b.vx && k.vy === b.vy && k.vz === b.vz) return k.n;
  k.match = match; k.tick = match.simTick; k.x = b.x; k.y = b.y; k.z = b.z; k.vx = b.vx; k.vy = b.vy; k.vz = b.vz;
  k.n = predictPath(match, ARM.windowTicks, 1, ARM_PATH);
  return k.n;
}

/** 지금 공이 p 의 동료가 찬, 날아가는 크로스인가. */
function mateCross(match, p) {
  const b = match.ball;
  const pass = b.pass;
  if (b.mode !== 'free' || b.grounded || !pass || pass.kind !== 'cross' || pass.from < 0 || pass.from === p.id) return false;
  return match.players[pass.from].team === p.team;
}

/** 크로스의 예측 경로 가운데 p 에 수평으로 가장 가까운 높이 맞는 점 { t, x, y, z, d } (arm.radius 밖이면 null). */
function armPoint(match, p) {
  const n = armPath(match);
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = ARM_PATH[k];
    if (q.t < 2 || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bestD - 1e-6) { best = q; bestD = d; }
  }
  if (!best || bestD > ARM.radius) return null;
  return { t: best.t, x: best.x, y: best.y, z: best.z, d: bestD };
}

/**
 * 동료 크로스가 날아오고 p 가 준비(A · B 미리 누름)할 수 있는가 — 또는 이미 준비했는가. rules.hintFor 가 "헤딩 패스 / 헤딩 · 발리" 안내에 쓴다
 * (크로스가 오는 동안 넘겨받은 선수의 안내가 타격 · 태클로 남지 않게).
 */
export function crossArmable(match, p) {
  if (p.hasBall || !mateCross(match, p)) return false;
  if (match.core.pl[p.id].aerArm) return true;
  return !!armPoint(match, p);
}

/**
 * 선입력으로 남은 A · B 가 늦은 헤딩 누름인가: 누른 틱(simTick − (bufferTicks − 남은 틱))이 헤딩 · 발리 안내가 마지막으로 보인 틱(pl.aerSeen)
 * 에서 aerial.lateTicks 안이면 그 누름을 지운다 (상대가 먼저 머리에 맞혀 크로스가 끝났는데 K 가 허공 슬라이딩이 되지 않게).
 */
function dropLateAerial(match, pl, buf) {
  if (!(pl.aerSeen >= 0)) return;
  const late = (n) => match.simTick - (IN.bufferTicks - n) - pl.aerSeen <= AE.lateTicks;
  if (buf.b > 0 && late(buf.b)) buf.b = 0;
  if (buf.a > 0 && late(buf.a)) buf.a = 0;
}

function disarm(pl) {
  pl.aerArm = ''; pl.aerArmT = -1; pl.aerOff = false;
}

/** 준비한 누름의 타이밍: 누른 틱에서 접촉 틱까지가 AERIAL_LEAD ±perfectTicks 면 'perfect', 아니면 'ok'. */
function armTiming(match, pl, meet) {
  const lead = match.simTick + meet.t - pl.aerArmT;
  return Math.abs(lead - AERIAL_LEAD) <= AE.timing.perfectTicks ? 'perfect' : 'ok';
}

/** 준비한 선수: 만나는 자리가 생기면 공중 동작으로. 들어갔으면 true. 준비가 끝났으면(시간 · 공) 푼다. */
function armedStep(match, p) {
  const pl = match.core.pl[p.id];
  if (!pl.aerArm) return false;
  if (p.hasBall || !mateCross(match, p) || match.simTick - pl.aerArmT > ARM.windowTicks) { disarm(pl); return false; }
  const meet = aerialMeet(match, p);
  if (!meet) return false;
  const shoot = pl.aerArm === 'b';
  const timing = armTiming(match, pl, meet);
  disarm(pl);
  startAerial(match, p, meet, shoot, timing);
  return true;
}

/** 준비한 선수의 자동 다가가기 (drive 뒤): 만나는 자리 쪽으로 (준비한 자리에서 maxStep m 까지). 스틱을 90° 넘게 반대로 밀면 그 크로스 동안 풀린다. */
function armSteer(match, p) {
  const pl = match.core.pl[p.id];
  if (!pl.aerArm) return;
  if (p.hasBall || !mateCross(match, p)) { disarm(pl); return; }
  if (pl.aerOff) return;
  const t = armPoint(match, p);
  if (!t) return;
  const dx = t.x - p.x; const dz = t.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15) { pl.tvx = 0; pl.tvz = 0; return; }
  const ux = dx / d; const uz = dz / d;
  const s = stickOf(p);
  if (s.m >= IN.aimNeutral && (s.x * ux + s.z * uz) / s.m < 0) { pl.aerOff = true; return; }
  if (Math.hypot(p.x - pl.aerX, p.z - pl.aerZ) >= ARM.maxStep) { pl.tvx = 0; pl.tvz = 0; return; }
  const need = (d / Math.max(1, t.t)) * 60;
  const speed = Math.min(Math.max(need, p.d.runSpeed * 0.6), p.d.sprintSpeed) * surfaceAt(match, p.x, p.z).moveScale;
  pl.tvx = ux * speed; pl.tvz = uz * speed;
  pl.alongYaw = false;
  // 슛 준비면 몸을 상대 골문 쪽으로 열고, 헤딩 패스면 공 쪽을 본다
  if (pl.aerArm === 'b') { const gx = attackGoalX(p); pl.tyaw = yawOf(gx - p.x, -p.z); } else pl.tyaw = yawOf(ux, uz);
  pl.turn = PL.turn.run;
}

/** 머리 높이의 공이 가까이(hint 의 "헤딩" 과 같은 식) 떠 있는가 — 그동안 A · B 는 타격 · 태클로 쓰지 않고 선입력으로 남긴다. */
function aerialNear(match, p) {
  const b = match.ball;
  return b.mode === 'free' && !b.grounded && b.y > AE.minBallY && Math.hypot(b.x - p.x, b.z - p.z) < AE.reach * 2;
}

function startAerial(match, p, meet, shoot, timingOverride) {
  const gx = attackGoalX(p);
  const backToGoal = Math.abs(wrapAngle(yawOf(gx - p.x, -p.z) - p.yaw)) > AE.overhead.facingAway;
  let sub;
  if (!shoot) sub = 'headerPass';
  else if (backToGoal && meet.y >= AE.overhead.yMin && meet.y <= AE.overhead.yMax) sub = 'overhead';
  else if (meet.y <= AE.volley.yMax) sub = 'volley';
  else sub = 'header';
  const timing = timingOverride || aerialTiming(meet.t);
  const jump = meet.y > AE.header.yMin;
  setState(match, p, 'aerial', { sub, len: meet.t + AE.recoveryTicks, act: { foot: jump ? 'head' : 'R', contact: meet.t, done: false, timing, jump, mx: meet.x, mz: meet.z } });
  const dx = meet.x - p.x; const dz = meet.z - p.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.05) setVel(p, dx / dist, dz / dist, Math.min(8, (dist / meet.t) * 60));
  if (jump) {
    p.vy = PL.jump.vel * pitchOf(match).jumpScale;
    p.grounded = false;
    match.core.pl[p.id].airborneSelf = true;
    emit(match, 'jump', { by: p.id, kind: 'aerial', x: p.x, z: p.z });
  }
}

/** 공중 경합 (GDD 6.7): 같은 공을 노리고 떠 있던 상대보다 먼저 닿으면 기력 +0.08. */
function aerialContest(match, p) {
  const b = match.ball;
  for (const o of match.players) {
    if (o.team === p.team || o.state !== 'aerial' || !o.act || o.act.done) continue;
    if (Math.hypot(o.x - b.x, o.z - b.z) > AE.reach + PL.radius) continue;
    addKi(match, p, KI.aerialWin, 'aerialWin');
    return;
  }
}

function duelScore(match, p) {
  const DU = AE.duel;
  const xr = p.x * dirOf(p.team);
  const ownBox = xr <= -(L - F.goalArea.depth) && Math.abs(p.z) <= F.goalArea.halfWidth + 1;
  return DU.perfectBonus * (p.act && p.act.timing === 'perfect' ? 1 : 0) + DU.powerWeight * p.stats.power
    + DU.defenderBonus * (ownBox ? 1 : 0) + DU.noise * rand(match.rng.sim);
}

/**
 * 공중 경합의 판정 (GAMEPLAY_SPEC §3.6): p 가 접촉하는 틱에 같은 공을 노리는 상대가 ±tieTicks 안에 접촉하고 공 radius 안이면 한 번 견준다.
 * 진 쪽은 헛손질(whiff). p 가 지면 이긴 상대가 지금 공을 친다. p 가 쳐도 되면 true.
 */
function aerialDuel(match, p) {
  const b = match.ball;
  const DU = AE.duel;
  let rival = null; let rivalD = Infinity;
  for (const o of match.players) {
    if (o.team === p.team || o.state !== 'aerial' || !o.act || o.act.done) continue;
    if (Math.abs(o.act.contact - o.stateTick) > DU.tieTicks) continue;
    const d = Math.hypot(o.x - b.x, o.z - b.z);
    if (d > DU.radius || d >= rivalD) continue;
    rival = o; rivalD = d;
  }
  if (!rival) return true;
  const sp = duelScore(match, p);
  const so = duelScore(match, rival);
  const loser = sp >= so ? rival : p;
  const winner = loser === p ? rival : p;
  loser.act.done = true;
  emit(match, 'whiff', { by: loser.id, kind: loser.sub, x: loser.x, y: loser.y + 1, z: loser.z });
  addKi(match, winner, KI.aerialWin, 'aerialWin');
  if (winner === p) return true;
  winner.act.done = true;
  releaseAerial(match, winner, true);
  return false;
}

/** 헤딩 패스 (GAMEPLAY_SPEC §3.7): 스틱 ±cone · 4–20 m 의 동료. 없으면 우리 진영 = 위쪽 걷어내기, 상대 진영 = 스틱 쪽 빈 곳. */
function releaseHeaderPass(match, p) {
  const b = match.ball;
  const HP = AE.headerPass;
  const q = pickReceiver(match, p, { cone: HP.cone, coneMax: HP.cone, minDist: HP.minDist, maxDist: HP.maxDist, air: true });
  const aim = aimDir(p);
  const dir = dirOf(p.team);
  if (!q && p.x * dir < 0) {
    // 걷어내기: 위쪽(상대 골문 쪽) 성분을 minUpfield 이상으로, 우리 골문 입구로는 절대 가지 않는다
    const C = AE.clear;
    let ux = aim.x; let uz = aim.z;
    if (ux * dir < C.minUpfield) {
      ux = C.minUpfield * dir;
      const side = Math.abs(uz) > 1e-3 ? Math.sign(uz) : (p.z >= 0 ? 1 : -1);
      uz = side * Math.sqrt(1 - C.minUpfield * C.minUpfield);
    }
    const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
    ballKick(match, p, { x: ux * C.speed, y: C.up, z: uz * C.speed }, null, { kind: 'headerPass', foot: 'head', cls: 'header', mag: null });
    b.pass = null;
    emit(match, 'pass', { by: p.id, to: -1, kind: 'headerPass', x: b.x, y: b.y, z: b.z, tx: b.x + ux * 18, tz: b.z + uz * 18, speed: C.speed, oneTouch: true });
    match.teams[p.team].stats.passes += 1;
    p.rec.passes += 1;
    return;
  }
  let tx; let tz; let v;
  if (q) {
    tx = q.x + q.vx * 0.3; tz = q.z + q.vz * 0.3;
    const d = Math.hypot(tx - b.x, tz - b.z) || 1;
    v = Math.min(AE.headerPassMaxSpeed, groundPassSpeed(match, d, PS.ground.arriveSpeed, AE.headerPassMaxSpeed));
  } else {
    tx = b.x + aim.x * HP.spaceDist; tz = b.z + aim.z * HP.spaceDist;
    v = HP.spaceSpeed;
  }
  const d = Math.hypot(tx - b.x, tz - b.z) || 1;
  const ux = (tx - b.x) / d; const uz = (tz - b.z) / d;
  ballKick(match, p, { x: ux * v, y: 1.5, z: uz * v }, null, { kind: 'headerPass', foot: 'head', cls: 'header', mag: null });
  b.pass = { from: p.id, to: q ? q.id : -1, kind: 'headerPass', tick: match.simTick, oneTouch: true };
  emit(match, 'pass', { by: p.id, to: q ? q.id : -1, kind: 'headerPass', x: b.x, y: b.y, z: b.z, tx, tz, speed: v, oneTouch: true });
  match.teams[p.team].stats.passes += 1;
  p.rec.passes += 1;
  onHumanPass(match, p, q, tx, tz);
}

function releaseAerial(match, p, duelDone = false) {
  const b = match.ball;
  const a = p.act;
  if (b.mode !== 'free' || Math.hypot(b.x - p.x, b.z - p.z) > 1.2 || b.y > AE.header.yMax + 0.3) {
    emit(match, 'whiff', { by: p.id, kind: p.sub, x: p.x, y: p.y + 1, z: p.z });
    return;
  }
  if (!duelDone && !aerialDuel(match, p)) return;
  if (!duelDone) aerialContest(match, p);
  const T = AE.timing;
  const perfect = a.timing === 'perfect';
  const ok = a.timing === 'ok';
  const tScale = perfect ? T.perfectSpeedScale : ok ? T.okSpeedScale : T.sloppySpeedScale;
  const tErr = perfect ? 1 : ok ? T.okErrorScale : T.sloppyErrorScale;
  if (p.sub === 'headerPass') { releaseHeaderPass(match, p); return; }
  const def = AE[p.sub];
  // 헤딩 · 발리 슛은 B 로 '골문으로' 무장한 것: 떨어지는 자리로 달려가느라 골문을 등졌어도 골문을 노린다 (몸이 돌아간 만큼
  // shotError 의 offBalance 가 오차를 더한다). 걷어내기처럼 보는 방향으로 날리지 않는다
  const aim = shotAim(match, p, true);
  let tx = aim.tx; let tz = aim.tz;
  if (p.sub === 'overhead') { tx = attackGoalX(p); tz = clamp(b.z, -SH.aim.goalHalf, SH.aim.goalHalf); }
  let ux = tx - b.x; let uz = tz - b.z;
  const d = Math.hypot(ux, uz) || 1;
  ux /= d; uz /= d;
  const v = p.d.shotMax * def.speedScale * tScale;
  const th = launchAngle(match, d, 1.2, v, 0.5) - (b.y - BALANCE.ball.radius) / Math.max(d, 1);
  const err = shotError(match, p, ux, uz, false, false, def.errorScale * tErr);
  const ang = yawOf(ux, uz) + err.h;
  const el = clamp(th + err.v, -0.35, 0.6);
  ux = Math.sin(ang); uz = Math.cos(ang);
  const hz = v * Math.cos(el);
  const cls = p.sub === 'header' ? 'header' : perfect ? 'kick_perfect' : 'volley';
  ballKick(match, p, { x: ux * hz, y: v * Math.sin(el), z: uz * hz }, null, { kind: p.sub, foot: a.foot === 'head' ? 'head' : 'R', cls, mag: 1 });
  finishShot(match, p, p.sub, 1, perfect, false, v, tx, 1.2, tz);
}

// ── 격투 행동의 시작 ───────────────────────────────────────────────────────────

function lockOn(match, p) {
  const C = CB.chain;
  let best = null; let bestD = Infinity;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > C.lockOnRange || d >= bestD) continue;
    if (Math.abs(wrapAngle(yawOf(dx, dz) - p.yaw)) > C.lockOnArc) continue;
    best = o; bestD = d;
  }
  if (best) {
    const want = yawOf(best.x - p.x, best.z - p.z);
    const dy = clamp(wrapAngle(want - p.yaw), -C.lockOnTurn, C.lockOnTurn);
    p.yaw = wrapAngle(p.yaw + dy);
  }
  return best ? best.id : -1;
}

function startStrike(match, p, index) {
  const kinds = ['jab', 'hook', 'roundhouse'];
  const kind = kinds[index];
  const def = strikeDef(kind);
  const counter = p.counter > 0;
  const startup = Math.max(1, def.startup - (counter ? CB.perfectDodge.counterStartupCut : 0));
  const target = lockOn(match, p);
  setState(match, p, 'strike', {
    sub: kind, len: startup + def.active + def.recovery,
    act: { chain: index + 1, startup, active: def.active, recovery: def.recovery, cancelFrom: def.cancelFrom, hit: false, counter, target, hits: [] },
  });
  if (counter) p.counter = 0;
  p.chain = (index + 1) % 3;
  p.chainExpire = startup + def.active + def.recovery + CB.chain.resetTicks;
  emit(match, 'swing', { by: p.id, kind, chain: index, counter, x: p.x, y: p.y + 1.2, z: p.z, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw) });
}

/** 상대(공 가진 상대 먼저) 가운데 (ux, uz) ±cone · range 안에서 가장 가까운 선수. 없으면 null. */
function aimTarget(match, p, ux, uz, cone, range) {
  const b = match.ball;
  const carrier = b.mode === 'owned' && b.owner >= 0 && match.players[b.owner].team !== p.team ? match.players[b.owner] : null;
  const base = yawOf(ux, uz);
  if (carrier && Math.hypot(carrier.x - p.x, carrier.z - p.z) <= range && Math.abs(wrapAngle(yawOf(carrier.x - p.x, carrier.z - p.z) - base)) <= cone && isHittable(match, carrier)) return carrier;
  let best = null; let bestD = Infinity;
  for (const o of match.players) {
    if (o.team === p.team || o.state === 'out' || !isHittable(match, o)) continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > range || d >= bestD) continue;
    if (Math.abs(wrapAngle(yawOf(dx, dz) - base)) > cone) continue;
    best = o; bestD = d;
  }
  return best;
}

/**
 * 어깨치기 (GDD 7.4, GAMEPLAY_SPEC §4.3): 스틱(없으면 몸) 방향 → ±35° · 3.2 m 안의 상대로 자동 조준 → 달리는 중이면 달리는
 * 방향에서 60° 까지. 몸은 준비 3틱 동안 그쪽으로 돈다. 돌진 거리는 빠르기에 비례(서서 하면 짧은 밀치기).
 */
function startBarge(match, p) {
  const B = CB.barge;
  const a = aimLatched(match, p, 0);
  let dx = a.x; let dz = a.z;
  const t = aimTarget(match, p, dx, dz, B.aim.cone, B.aim.range);
  if (t) { const d = Math.hypot(t.x - p.x, t.z - p.z) || 1; dx = (t.x - p.x) / d; dz = (t.z - p.z) / d; }
  if (p.speed > 2) {
    const vy = yawOf(p.vx, p.vz);
    const off = wrapAngle(yawOf(dx, dz) - vy);
    if (Math.abs(off) > B.maxTurnFromVel) { const y = vy + Math.sign(off) * B.maxTurnFromVel; dx = Math.sin(y); dz = Math.cos(y); }
  }
  const dashScale = clamp(p.speed / B.minSpeed, B.dashScaleMin, 1);
  const yaw0 = p.yaw;
  const turn = wrapAngle(yawOf(dx, dz) - yaw0);
  // 큰 돌기(서서 뒤로 등): 20° 마다 +1틱 제자리에서 몸을 돌린 뒤 돌진 — 3틱에 180° 휙 돌지 않는다 (fix-gameplay F7)
  const T = B.turn;
  const pivot = Math.abs(turn) <= T.free ? 0 : Math.min(T.maxExtra, Math.ceil((Math.abs(turn) - T.free) / T.perExtraTick - 1e-6));
  const startup = B.startup + pivot;
  setState(match, p, 'barge', { len: startup + B.active + B.recovery, act: { startup, pivot, active: B.active, recovery: B.recovery, hit: false, hits: [], dx, dz, s0: p.speed, dash: B.dash * dashScale, yaw0, turn, aimed: !!t } });
  spendStamina(p, PL.stamina.costBarge);
  emit(match, 'swing', { by: p.id, kind: 'barge', chain: 0, counter: false, x: p.x, y: p.y + 1.2, z: p.z, dx, dz, aimed: !!t });
}

function slideScale(match) {
  const ice = pitchHazard(match, 'slide');
  const sand = pitchHazard(match, 'softSand');
  return (ice ? ice.tackleDistScale : 1) * (sand ? sand.slideScale : 1);
}

/** 미끄럼 활성 구간에서 tau 초 동안 가는 거리 (11 → 5 m/s 선형 감속 × scale). */
function slideTravel(S, scale, tau) {
  const Ta = S.active / 60;
  const t = clamp(tau, 0, Ta);
  return (S.speedStart * t + ((S.speedEnd - S.speedStart) * t * t) / (2 * Ta)) * scale + (tau > Ta ? (tau - Ta) * S.speedEnd * scale * 0.3 : 0);
}

/** 거리 d 를 가는 활성 구간의 시간(초). 이분법 12번. */
function slideTime(S, scale, d) {
  let lo = 0; let hi = S.active / 60 * 2;
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (slideTravel(S, scale, mid) < d) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** 방향 (ux, uz) 의 몸 돌기에 드는 준비 틱 (60° 까지는 기본, 넘으면 20° 마다 +1, 최대 +6). */
function slideStartup(S, p, ux, uz) {
  const delta = Math.abs(wrapAngle(yawOf(ux, uz) - p.yaw));
  if (delta <= S.turn.free) return S.startup;
  return S.startup + Math.min(S.turn.maxExtra, Math.ceil((delta - S.turn.free) / S.turn.perExtraTick - 1e-6));
}

/**
 * 슬라이딩의 자동 조준 (GAMEPLAY_SPEC §4.2, fix-gameplay F5): 상대가 가진 공 또는 0.9 m 아래의 흐른 공이 가까우면 공 길(공 가진 선수 ·
 * 공의 속도) 위에서 미끄럼(준비 틱 + 11→5 m/s 의 활성 구간 + 발끝)이 먼저 닿는 자리 P 를 2틱 간격으로 찾되, 짧은 앞섬(leadTicks)까지만 —
 * 멀리 앞질러 간 자리는 공 가진 선수가 방향을 바꾸거나 공을 차 버리면 엉뚱한 쪽이 된다. 그 안에 닿는 자리가 없으면 준비가 끝날 때의
 * 공 자리(지금 공 + 속도 × 준비 시간)를 노린다. 노리는 자리가 스틱 ±cone 안이거나 지금 공 · 공 가진 몸이 ±nowCone 안일 때만,
 * 스틱에서 최대 maxCorrect(30°) 만 돈다 — 미끄럼은 스틱 쪽으로 가고, 몸 앞 원뿔 안에서 공 쪽으로 살짝 고칠 뿐이다.
 */
function slideAim(match, p, ux, uz) {
  const S = CB.slide;
  const A = S.aim;
  const b = match.ball;
  let vx; let vz; let c = null;
  if (b.mode === 'owned' && b.owner >= 0) {
    c = match.players[b.owner];
    if (c.team === p.team) return null;
    vx = c.vx; vz = c.vz;
  } else if (b.mode === 'free' && b.y <= S.maxHitY) { vx = b.vx; vz = b.vz; }
  else return null;
  const d0 = Math.hypot(b.x - p.x, b.z - p.z);
  if (d0 > A.reach + 1) return null;
  const base = yawOf(ux, uz);
  // 지금 공 또는 공 가진 선수의 몸이 ±nowCone 안이면 (공은 몸 앞 0.5 m — 몸은 30° 안인데 공이 42° 일 수 있다)
  const nowOk = Math.abs(wrapAngle(yawOf(b.x - p.x, b.z - p.z) - base)) <= A.nowCone
    || (!!c && Math.abs(wrapAngle(yawOf(c.x - p.x, c.z - p.z) - base)) <= A.nowCone);
  const scale = slideScale(match);
  const reachFoot = S.length * 0.6 + S.ballReach * 0.5;
  const Ta = S.active / 60;
  let bx = 0; let bz = 0; let bd = 0; let found = false;
  for (let k = 0; k <= A.leadTicks; k += 2) {
    const t = k / 60;
    const px = b.x + vx * t; const pz = b.z + vz * t;
    const dx = px - p.x; const dz = pz - p.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    const su = slideStartup(S, p, dx / d, dz / d) / 60;
    const gap = d - (reachFoot + (t > su ? slideTravel(S, scale, Math.min(t - su, Ta)) : 0));
    if (gap <= 0) { bx = dx; bz = dz; bd = d; found = true; break; }
  }
  if (!found) {
    // 닿는 자리가 짧은 앞섬 안에 없다: 준비가 끝날 때의 공 자리 (멀리 앞서 가지 않는다)
    const su = S.startup / 60;
    bx = b.x + vx * su - p.x; bz = b.z + vz * su - p.z;
    bd = Math.hypot(bx, bz);
  }
  if (bd < 1e-3 || bd > A.reach + A.leadSlack) return null;
  const off = wrapAngle(yawOf(bx, bz) - base);
  if (!nowOk && Math.abs(off) > A.cone) return null;
  if (Math.abs(off) > A.maxCorrect) { const y = base + Math.sign(off) * A.maxCorrect; return { x: Math.sin(y), z: Math.cos(y), d: bd }; }
  return { x: bx / bd, z: bz / bd, d: bd };
}

/**
 * 슬라이딩 태클 (GDD 7.4, GAMEPLAY_SPEC §4.2): 스틱(0.3 이상) 아니면 몸 방향 + 자동 조준. 몸은 준비 틱 동안 고르게 돈다(누르는 틱에
 * 휙 돌지 않는다 — 60° 넘게 돌면 준비가 길어진다). 가까운 목표면 미끄럼이 짧다. act.phase = windup → slide → down → rise.
 */
function startSlide(match, p) {
  const S = CB.slide;
  // 스틱(stickMin 이상), 방향키를 K 와 함께 놓았으면 aimLatchTicks 안의 마지막 스틱, 아니면 몸 방향
  const st = stickOf(p);
  let ux; let uz;
  if (st.m >= S.stickMin) { ux = st.x / st.m; uz = st.z / st.m; } else { const la = aimLatched(match, p, 0); ux = la.x; uz = la.z; }
  const aim = slideAim(match, p, ux, uz);
  const dx = aim ? aim.x : ux; const dz = aim ? aim.z : uz;
  const startup = slideStartup(S, p, dx, dz);
  const lunge = aim ? clamp((aim.d + S.lunge.extra) / S.lunge.full, S.lunge.minScale, 1) : 1;
  const yaw0 = p.yaw;
  const turn = wrapAngle(yawOf(dx, dz) - yaw0);
  setState(match, p, 'slide', {
    len: startup + S.active + S.recovery,
    act: { startup, active: S.active, recovery: S.recovery, dx, dz, got: 'none', hits: [], phase: 'windup', yaw0, turn, lunge, vx0: p.vx, vz0: p.vz, aimed: !!aim },
  });
  spendStamina(p, PL.stamina.costSlide);
  emit(match, 'swing', { by: p.id, kind: 'slide', chain: 0, counter: false, x: p.x, y: p.y + 0.4, z: p.z, dx, dz, aimed: !!aim });
}

function startDodge(match, p) {
  const D = CB.dodge;
  const a = aimDir(p);
  setState(match, p, 'dodge', { sub: 'roll', len: D.total, act: { dx: a.x, dz: a.z, iStart: D.iStart, iEnd: D.iEnd, perfect: false } });
  spendStamina(p, PL.stamina.costDodge);
  emit(match, 'dodge', { by: p.id, kind: 'roll', dx: a.x, dz: a.z, x: p.x, z: p.z });
}

function startSpin(match, p) {
  const S = CB.spin;
  const a = aimDir(p);
  const side = Math.sin(p.yaw) * a.z - Math.cos(p.yaw) * a.x > 0 ? 'L' : 'R';
  setState(match, p, 'spin', { sub: side, len: S.total, act: { dx: a.x, dz: a.z, iStart: S.iStart, iEnd: S.iEnd, perfect: false } });
  p.cdSpin = S.cooldown;
  spendStamina(p, PL.stamina.costSpin);
  emit(match, 'dodge', { by: p.id, kind: 'spin', dx: a.x, dz: a.z, x: p.x, z: p.z });
}

// ── 새 행동 고르기 (idle · move) ───────────────────────────────────────────────

function startFromFree(match, p) {
  const buf = p.buf;
  const pl = match.core.pl[p.id];
  if (buf.ult > 0) { buf.ult = 0; specialPress(match, p, true); if (p.state !== 'idle' && p.state !== 'move') return; }
  if (buf.s > 0) { buf.s = 0; specialPress(match, p, false); if (p.state !== 'idle' && p.state !== 'move') return; }
  if (p.hasBall) {
    if (buf.c > 0 && p.cdSpin <= 0) { buf.c = 0; startSpin(match, p); return; }
    if (buf.b > 0) { buf.b = 0; startShotCharge(match, p); return; }
    if (pl.relA > 0) { const h = pl.relA; pl.relA = 0; startPass(match, p, h); return; }
    if (p.hold.a >= 30) { buf.a = 0; startPass(match, p, p.hold.a); return; }
    return;
  }
  if (armedStep(match, p)) return;
  if (buf.b > 0 || buf.a > 0) {
    const meet = aerialMeet(match, p);
    if (meet) { const shoot = buf.b > 0; buf.a = 0; buf.b = 0; disarm(pl); startAerial(match, p, meet, shoot); return; }
    // 날아오는 동료 크로스: 미리 누른 A · B 는 "준비" (GAMEPLAY_SPEC §3.6)
    if (mateCross(match, p) && armPoint(match, p)) {
      pl.aerArm = buf.b > 0 ? 'b' : 'a'; pl.aerArmT = match.simTick; pl.aerX = p.x; pl.aerZ = p.z; pl.aerOff = false;
      buf.a = 0; buf.b = 0;
      return;
    }
  }
  if (buf.c > 0 && p.cdDodge <= 0) { buf.c = 0; disarm(pl); startDodge(match, p); return; }
  // 머리 높이 공이 곁에 떠 있으면(안내 "헤딩") A · B 는 타격 · 태클이 아니다 — 만나는 자리가 생길 때까지 선입력으로 남긴다
  if ((buf.a > 0 || buf.b > 0) && aerialNear(match, p)) return;
  // 발밑으로 오는 공을 기다리는 A · B 는 원터치의 누름이다 (GDD 6.3) — 타격 · 태클로 쓰지 않는다
  if ((buf.a > 0 || buf.b > 0) && expectingBall(match, p)) return;
  // 헤딩 · 발리 안내를 보던 중(또는 꺼진 직후 lateTicks 안)에 누른 K · J 가 공중 경합이 먼저 끝나 쓸 데가 없어졌다: 늦은 헤딩 누름이다 —
  // 허공으로 슬라이딩 · 잽을 하지 않고 버린다 (사람 조종 선수만)
  if (p.ctrl >= 0) dropLateAerial(match, pl, buf);
  if (buf.b > 0) { buf.b = 0; startSlide(match, p); return; }
  if (buf.a > 0) {
    buf.a = 0;
    if (wantsBarge(p)) startBarge(match, p);
    else startStrike(match, p, p.chainExpire > 0 ? p.chain : 0);
  }
}

/**
 * 공 없는 A 가 어깨치기인가 (GAMEPLAY_SPEC §4.1): 스프린트 단추(Shift · 터치 스틱 끝까지)를 누른 채 기력(스태미나) 6 이상이면 빠르기와
 * 상관없이, 아니면 예전 규칙(직전 틱에 6 m/s 넘게 스프린트 중). rules.hintFor 의 "어깨치기" 안내도 같은 식.
 */
export function wantsBarge(p) {
  if (p.hasBall) return false;
  if (p.cmd.sprint && p.stamina >= CB.barge.staminaMin) return true;
  return p.sprinting && p.speed >= CB.barge.minSpeed;
}

/**
 * 공이 곧(원터치 창 안에) 이 선수의 발밑으로 오는가: 동료가 이 선수에게 찬 패스가 날아가는 중이거나,
 * 낮게 굴러오는 자유 공의 직선 경로가 원터치 창 안에 받는 반경을 지난다.
 */
function expectingBall(match, p) {
  const b = match.ball;
  if (b.mode !== 'free') return false;
  const pass = b.pass;
  if (pass && pass.to === p.id && pass.from >= 0 && match.players[pass.from].team === p.team) return true;
  if (b.y > TR.footMaxY) return false;
  const rx = b.x - p.x; const rz = b.z - p.z;
  const v2 = b.vx * b.vx + b.vz * b.vz;
  if (v2 < 1) return false;
  const tMax = PS.oneTouch.bufferTicks / 60;
  const t = clamp(-(rx * b.vx + rz * b.vz) / v2, 0, tMax);
  return Math.hypot(rx + b.vx * t, rz + b.vz * t) <= TR.radius;
}

/**
 * 패스를 받는 선수의 자동 접근 (GDD 6.3): 찬 뒤 20틱 동안 공의 경로 쪽으로 최대 1.2 m.
 * 스틱을 경로와 반대로 밀면 그 패스 동안은 풀린다.
 */
function receiverAssist(match, p) {
  const b = match.ball;
  const pass = b.pass;
  if (b.mode !== 'free' || !pass || pass.to !== p.id || pass.from < 0 || match.players[pass.from].team !== p.team) return;
  if (pass.kind === 'cross') return;   // 크로스는 준비(armSteer)가 다가간다
  const pl = match.core.pl[p.id];
  if (pl.assistTick !== pass.tick) { pl.assistTick = pass.tick; pl.assist = 0; pl.assistOff = false; }
  if (pl.assistOff || pl.assist >= TR.assistMaxStep - 1e-6 || match.simTick - pass.tick > TR.assistTicks) return;
  const sp2 = b.vx * b.vx + b.vz * b.vz;
  if (sp2 < 0.25) return;
  const rx = p.x - b.x; const rz = p.z - b.z;
  const t = Math.max(0, (rx * b.vx + rz * b.vz) / sp2);
  const dx = b.x + b.vx * t - p.x; const dz = b.z + b.vz * t - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) return;
  const ux = dx / d; const uz = dz / d;
  const s = stickOf(p);
  if (s.m > 0 && (s.x * ux + s.z * uz) / s.m < -0.5) { pl.assistOff = true; return; }
  const rate = TR.assistMaxStep / TR.assistTicks;                    // m / 틱
  const step = Math.min(rate * p.ts, TR.assistMaxStep - pl.assist, d);
  p.x += ux * step; p.z += uz * step;
  pl.assist += step;
}

// ── 상태의 진행 ────────────────────────────────────────────────────────────────

function toFree(match, p) {
  setState(match, p, p.speed > 0.3 ? 'move' : 'idle');
}

function cineFor(match, id) {
  if (match.cine && match.cine.by === id) return true;
  for (const c of match.cineQ) if (c.by === id) return true;
  return false;
}

function tickCharge(match, p, prev) {
  const pl = match.core.pl[p.id];
  const a = p.act;
  if (p.sub === 'special') {
    drive(match, p, PL.speed.chargeMoveScale, PL.turn.chargeScale);
    if (!a.requested && a.kind === 'shot' && !p.hasBall) { toFree(match, p); return; } // 5.3: charge → idle(공을 잃음)
    if (a.requested) {
      // 받아들여진 요청은 같은 틱에 컷인이 걸리고 onCineEnd 가 special 로 바꾼다. 그 흐름이 끊겼으면 풀어 준다 (끼임 방지).
      if (p.stateTick > a.max + 20 && !cineFor(match, p.id)) toFree(match, p);
      return;
    }
    const released = pl.relS > 0;
    if (released || p.stateTick >= a.max) {
      const ticks = released ? pl.relS : Math.round(p.stateTick);
      pl.relS = 0;
      a.requested = true;
      const ok = modsOf(match).specials.requestSpecial(match, p, a.kind, ticks);
      if (!ok && p.state === 'charge') toFree(match, p);
    }
    return;
  }
  if (!p.hasBall) { emit(match, 'shotCharged', { by: p.id, stage: 'cancel' }); toFree(match, p); return; }
  if (p.buf.c > 0) {
    p.buf.c = 0;
    emit(match, 'shotCharged', { by: p.id, stage: 'cancel' });
    if (p.cdSpin <= 0) { toFree(match, p); startSpin(match, p); } else { toFree(match, p); startDodge(match, p); }
    return;
  }
  drive(match, p, PL.speed.chargeMoveScale, PL.turn.chargeScale);
  if (crossed(prev, p.stateTick, SH.perfectFrom)) emit(match, 'shotCharged', { by: p.id, stage: 'perfect' });
  if (crossed(prev, p.stateTick, SH.overchargeTicks)) emit(match, 'shotCharged', { by: p.id, stage: 'over' });
  if (pl.relB > 0) { const h = pl.relB; pl.relB = 0; startShotKick(match, p, h, false); return; }
  if (p.stateTick >= SH.autoReleaseTicks) {
    emit(match, 'shotCharged', { by: p.id, stage: 'auto' });
    startShotKick(match, p, Math.round(p.stateTick), true);
  }
}

function tickKick(match, p, prev) {
  const a = p.act;
  hold(match, p);
  p.vx *= 0.85; p.vz *= 0.85;
  if (!a.done && crossed(prev, p.stateTick, a.contact)) {
    a.done = true;
    if (p.hasBall) {
      if (p.sub === 'gkThrow' || p.sub === 'gkPunt') releaseKeeperKick(match, p);
      else if (p.sub === 'shot' || p.sub === 'clear') releaseShot(match, p);
      else releasePass(match, p);
    }
  }
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

function tickAerial(match, p, prev) {
  const a = p.act;
  if (!a.done && crossed(prev, p.stateTick, a.contact)) { a.done = true; releaseAerial(match, p); }
  if (a.done && p.grounded) { p.vx *= 0.8; p.vz *= 0.8; }
  if (p.stateTick >= p.stateLen && p.grounded) toFree(match, p);
}

function tickStrike(match, p, prev) {
  const a = p.act;
  const def = strikeDef(p.sub);
  const lungeT = a.startup + a.active;
  if (p.stateTick <= lungeT) setVel(p, Math.sin(p.yaw), Math.cos(p.yaw), (def.lunge / lungeT) * 60);
  else { p.vx *= 0.6; p.vz *= 0.6; }
  if (!a.hit && crossed(prev, p.stateTick, lungeT)) emit(match, 'whiff', { by: p.id, kind: p.sub, x: p.x + Math.sin(p.yaw) * def.range, y: p.y + 1.2, z: p.z + Math.cos(p.yaw) * def.range });
  if (a.hit && p.buf.s > 0 && BALANCE.special.hitCancel) { p.buf.s = 0; specialPress(match, p, false); if (p.state !== 'strike') return; }
  if (p.buf.a > 0 && a.chain < 3 && p.stateTick >= a.cancelFrom) { p.buf.a = 0; startStrike(match, p, a.chain); return; }
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

function tickBarge(match, p) {
  const a = p.act;
  const B = CB.barge;
  const dash = Number.isFinite(a.dash) ? a.dash : B.dash;
  if (p.stateTick <= a.startup) {
    // 준비: 몸을 돌진 방향으로 고르게 돌리며 적어도 달리기 빠르기로. 크게 돌 때(pivot 틱)는 먼저 제자리에서 돈다
    if (Number.isFinite(a.turn)) p.yaw = wrapAngle(a.yaw0 + a.turn * Math.min(1, p.stateTick / Math.max(1, a.startup)));
    if (a.pivot > 0 && p.stateTick <= a.pivot) { p.vx *= 0.7; p.vz *= 0.7; }
    else setVel(p, a.dx, a.dz, Math.max(a.s0, Math.min(B.minSpeed, p.d.runSpeed)));
  } else if (p.stateTick <= a.startup + a.active) {
    if (Number.isFinite(a.turn)) p.yaw = wrapAngle(a.yaw0 + a.turn);
    setVel(p, a.dx, a.dz, Math.max(a.s0, (dash / a.active) * 60));
  } else { p.vx *= 0.8; p.vz *= 0.8; }
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

function slidePhase(a, p, S) {
  const t = p.stateTick;
  const act = a.startup + a.active;
  if (t <= a.startup) return 'windup';
  if (t <= act) return 'slide';
  return t - act <= (p.stateLen - act) * S.phase.downFrac ? 'down' : 'rise';
}

function tickSlide(match, p, prev) {
  const a = p.act;
  const S = CB.slide;
  const scale = slideScale(match) * (Number.isFinite(a.lunge) ? a.lunge : 1);
  if (p.stateTick <= a.startup) {
    // 준비: 몸과 속도를 미끄럼 방향으로 고르게 돌린다 (달려온 속도가 방향을 바꾸며 이어진다)
    const f = Math.min(1, p.stateTick / Math.max(1, a.startup));
    if (Number.isFinite(a.turn)) p.yaw = wrapAngle(a.yaw0 + a.turn * f);
    if (Number.isFinite(a.vx0)) {
      const s0 = Math.hypot(a.vx0, a.vz0);
      const sF = s0;   // 서 있던 선수는 준비 동안 제자리 (헛친 태클 거리 = 활성 구간의 미끄럼 — GDD 18.1 표)
      p.vx = a.vx0 * (1 - f) + a.dx * sF * f; p.vz = a.vz0 * (1 - f) + a.dz * sF * f;
    }
  } else if (p.stateTick <= a.startup + a.active) {
    if (Number.isFinite(a.turn)) p.yaw = wrapAngle(a.yaw0 + a.turn);
    const u = (p.stateTick - a.startup) / a.active;
    setVel(p, a.dx, a.dz, (S.speedStart + (S.speedEnd - S.speedStart) * u) * scale);
  } else { p.vx *= 0.5; p.vz *= 0.5; }   // 회복: 누운 채 곧 멈춘다 (태클 거리는 활성 구간의 미끄럼 — GDD 18.1)
  if (crossed(prev, p.stateTick, a.startup + a.active) && a.got === 'none') {
    emit(match, 'tackle', { by: p.id, result: 'whiff', victim: -1, x: p.x, z: p.z });
    p.stateLen += S.whiffRecovery - S.recovery;
  }
  a.phase = slidePhase(a, p, S);
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

function tickDodge(match, p) {
  const a = p.act;
  const D = p.state === 'dodge' ? CB.dodge : CB.spin;
  const ice = pitchHazard(match, 'slide');
  const scale = p.state === 'dodge' && ice ? ice.dodgeDistScale : 1;
  if (p.stateTick <= D.moveTicks) setVel(p, a.dx, a.dz, (D.distance / D.moveTicks) * 60 * scale);
  else { p.vx *= 0.6; p.vz *= 0.6; }
  if (p.state === 'spin') {
    const pl = match.core.pl[p.id];
    pl.tyaw = Math.atan2(a.dx, a.dz); pl.turn = 0;
    p.yaw = wrapAngle(p.yaw + (p.sub === 'L' ? 1 : -1) * (2 * Math.PI / D.total) * p.ts);
  }
  if (p.state === 'dodge' && p.buf.a > 0 && p.stateTick >= CB.dodge.cancelFrom) {
    p.buf.a = 0; p.cdDodge = CB.dodge.cooldown; startStrike(match, p, 0); return;
  }
  if (p.stateTick >= p.stateLen) {
    if (p.state === 'dodge') p.cdDodge = CB.dodge.cooldown;
    else { p.yaw = Math.atan2(a.dx, a.dz); if (p.hasBall) match.ball.exposed = Math.max(match.ball.exposed, DR.exposed.spinRecoveryTicks); }
    toFree(match, p);
  }
}

function mashed(p) {
  return p.hold.a === 1 || p.hold.b === 1 || p.hold.c === 1 || p.hold.s === 1;
}

function tickDown(match, p) {
  const a = p.act;
  const K = CB.knockdown;
  if (mashed(p) && a.total - BALANCE.input.mashPerPressTicks >= K.minTicks) {
    a.total -= BALANCE.input.mashPerPressTicks;
    p.stateLen = Math.max(1, p.stateLen - BALANCE.input.mashPerPressTicks);
    a.mash += 1;
  }
  if (p.stateTick >= p.stateLen) {
    const m = a.mash;
    setState(match, p, 'getup', { len: K.getupTicks });
    emit(match, 'getup', { by: p.id, mashed: m });
  }
}

function tickGetup(match, p) {
  if (p.stateTick >= p.stateLen) {
    p.invuln = CB.knockdown.wakeInvulnTicks;
    p.poise = p.d.poiseMax;
    p.poiseDelay = 0;
    setState(match, p, 'idle');
  }
}

function tickStun(match, p) {
  const a = p.act;
  if (p.sub === 'freeze' && mashed(p)) { a.mash += 1; p.stateLen = Math.max(1, p.stateLen - BALANCE.input.mashPerPressTicks); }
  if (p.sub === 'freeze' && p.hasBall) match.ball.exposed = Math.max(match.ball.exposed, Math.max(0, p.stateLen - p.stateTick));
  if (p.stateTick >= p.stateLen) {
    setState(match, p, 'idle');
    emit(match, 'stunEnd', { victim: p.id, broken: false });
  }
}

function tickLaunched(match, p) {
  const a = p.act;
  if (a.tech || p.buf.c <= 0 || p.vy >= 0) return;
  const g = pitchOf(match).gravity;
  const tLand = (p.vy + Math.sqrt(p.vy * p.vy + 2 * g * Math.max(0, p.y))) / g * 60;
  if (tLand > CB.knockdown.techWindowTicks) return;
  p.buf.c = 0;
  a.tech = true;
  const d = aimDir(p);
  const roll = (CB.knockdown.techRoll / Math.max(tLand, 1)) * 60;
  p.vx = d.x * Math.min(roll, 6); p.vz = d.z * Math.min(roll, 6);
  emit(match, 'dodge', { by: p.id, kind: 'tech', dx: d.x, dz: d.z, x: p.x, z: p.z });
}

function tickStagger(match, p) {
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

// ── 타이머 ─────────────────────────────────────────────────────────────────────

function tickTimers(match, p) {
  const ts = p.ts;
  if (p.cdDodge > 0) p.cdDodge = Math.max(0, p.cdDodge - ts);
  if (p.cdSpin > 0) p.cdSpin = Math.max(0, p.cdSpin - ts);
  if (p.reacq > 0) p.reacq = Math.max(0, p.reacq - ts);
  if (p.counter > 0) p.counter = Math.max(0, p.counter - ts);
  if (p.burst > 0) p.burst = Math.max(0, p.burst - ts);
  if (p.cutback > 0) p.cutback = Math.max(0, p.cutback - ts);
  if (p.chainExpire > 0) { p.chainExpire = Math.max(0, p.chainExpire - ts); if (p.chainExpire === 0) p.chain = 0; }
  if (p.comboExpire > 0) { p.comboExpire = Math.max(0, p.comboExpire - ts); if (p.comboExpire === 0) { p.combo = 0; p.comboTarget = -1; } }
  if (p.poiseDelay > 0) p.poiseDelay = Math.max(0, p.poiseDelay - ts);
  else if (p.poise < p.d.poiseMax) p.poise = Math.min(p.d.poiseMax, p.poise + CB.poise.regenPerSec * ts / 60);
  const pl = match.core.pl[p.id];
  if (pl.slowT > 0) pl.slowT = Math.max(0, pl.slowT - ts);
}

const FREE = { idle: 1, move: 1 };

function stepPlayer(match, p) {
  const pl = match.core.pl[p.id];
  if (p.state === 'out' || p.ts <= 0) return;
  tickTimers(match, p);
  const dbg = match.core.dbgSpecial;
  if (dbg && dbg.player === p.id) { match.core.dbgSpecial = null; modsOf(match).specials.requestSpecial(match, p, dbg.kind, 0); }
  if (p.isGK && keeperStep(match, p)) { advance(p); pl.relA = 0; pl.relB = 0; pl.relS = 0; return; }
  if (FREE[p.state]) {
    if (!p.scripted) startFromFree(match, p);
    if (FREE[p.state]) { drive(match, p, 1, 1); if (!p.scripted) { receiverAssist(match, p); armSteer(match, p); } }
  }
  if (pl.aerArm && !FREE[p.state]) disarm(pl);
  const prev = p.stateTick;
  advance(p);
  switch (p.state) {
    case 'charge': tickCharge(match, p, prev); break;
    case 'kick': tickKick(match, p, prev); break;
    case 'aerial': tickAerial(match, p, prev); break;
    case 'strike': tickStrike(match, p, prev); break;
    case 'barge': tickBarge(match, p); break;
    case 'slide': tickSlide(match, p, prev); break;
    case 'dodge': case 'spin': tickDodge(match, p); break;
    case 'stagger': tickStagger(match, p); break;
    case 'launched': tickLaunched(match, p); break;
    case 'down': tickDown(match, p); break;
    case 'getup': tickGetup(match, p); break;
    case 'stun': tickStun(match, p); break;
    default: break;
  }
  aftertouch(match, p);
  pl.relA = 0; pl.relB = 0; pl.relS = 0;
}

function advance(p) {
  p.stateTick += p.ts;
}

/** 7장 6단계 (play 에서만). */
export function stepActions(match) {
  for (const p of match.players) stepPlayer(match, p);
  modsOf(match).specials.commitSpecialRequests(match);
}

// ── 10단계의 훅: 받기 · 가로채기 · 몸 ───────────────────────────────────────────

function canTrap(match, p) {
  return (p.state === 'idle' || p.state === 'move') && p.reacq <= 0 && p.ts > 0 && p.grounded && !p.scripted;
}

/**
 * 공을 발밑에 들인다 (받기 · 가로채기). 원터치면 trap 사건 · 노출 없이 1틱 뒤에 찬다 (GDD 6.3).
 * 동료의 패스였으면 passDone — oneTouch 는 그 패스가 원터치로 찬 것이었는가(pass 사건의 같은 칸).
 */
function trapBall(match, p, b, touch) {
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  const kind = b.y <= TR.footMaxY ? 'foot' : 'chest';
  const pass = b.pass;
  const shot = b.shot;
  const fromMate = pass && pass.from >= 0 && pass.from !== p.id && match.players[pass.from].team === p.team;
  const fromOpp = (pass && pass.from >= 0 && match.players[pass.from].team !== p.team) || (shot && shot.team !== p.team);
  const at = { x: b.x, y: b.y, z: b.z };
  if (fromOpp) ballGive(match, p, 'intercept', pass ? 'intercept' : null);
  else ballGive(match, p, fromMate ? 'trap' : 'loose');
  if (!touch) {
    b.exposed = DR.exposed.trapTicks;
    emit(match, 'trap', { by: p.id, kind, x: at.x, y: at.y, z: at.z, speed, cls: 'trap' });
    applyFeel(match, 'trap', { attacker: p.id, ball: true });
  }
  if (fromMate) {
    const passer = match.players[pass.from];
    const long = pass.kind === 'lob' || pass.kind === 'cross' || Math.hypot(passer.x - p.x, passer.z - p.z) >= 20;
    const ot = !!pass.oneTouch;
    emit(match, 'passDone', { by: passer.id, to: p.id, kind: pass.kind, long, oneTouch: ot, x: at.x, y: at.y, z: at.z });
    match.teams[p.team].stats.passesDone += 1;
    addKi(match, passer, long ? KI.longPassDone : KI.passDone, 'passDone');
    if (ot) addKi(match, passer, KI.oneTouch, 'oneTouch');
    addKi(match, p, KI.passReceive, 'passReceive');
    match.core.assist = { from: passer.id, team: p.team, at: match.core.playTick };
  }
  if (touch) startOneTouch(match, p, touch);
}

/** 원터치 (GDD 6.3 · 6.4): 받은 틱에 kick 으로 들어가 다음 틱에 찬다. A = 패스(×1.1, 오차 +2°), B = 슛. */
function startOneTouch(match, p, touch) {
  const pl = match.core.pl[p.id];
  pl.otA = 0; pl.otB = 0; p.buf.a = 0; p.buf.b = 0;
  if (touch === 'b') { startShotKick(match, p, ONE_TOUCH_SHOT_HOLD, false, true); return; }
  const plan = planPass(match, p, p.hold.a);
  setState(match, p, 'kick', { sub: plan.kind, len: 1 + PS.recoveryTicks, act: passAct(p, plan, 1, true) });
}

/** 원터치로 들어온 A · B (창이 더 최근에 열린 쪽). 없으면 null. 머리 높이 공(가슴 받기)은 원터치가 없다. */
function oneTouchOf(match, p, b) {
  if (b.y > TR.footMaxY || p.scripted) return null;
  const pl = match.core.pl[p.id];
  if (!(pl.otA > 0) && !(pl.otB > 0)) return null;
  return (pl.otB || 0) > (pl.otA || 0) ? 'b' : 'a';
}

function capture(match) {
  const b = match.ball;
  if (b.mode !== 'free') return false;
  if (keeperCapture(match)) return true;
  const r = ballRadius(b);
  if (b.y > TR.chestMaxY + r) return false;
  let best = null; let bestD = Infinity; let ties = 0;
  for (const p of match.players) {
    if (!canTrap(match, p)) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    const radius = b.pass && b.pass.to === p.id ? TR.radiusTarget : TR.radius;
    if (d > radius) continue;
    const rel = Math.hypot(b.vx - p.vx, b.vy, b.vz - p.vz);
    if (rel > p.d.trapMax) continue;
    if (d < bestD - 1e-6) { best = p; bestD = d; ties = 1; }
    else if (Math.abs(d - bestD) <= 1e-6) { ties += 1; if (rand(match.rng.sim) * ties < 1) best = p; }
  }
  if (!best) return false;
  trapBall(match, best, b, oneTouchOf(match, best, b));
  return true;
}

function bodies(match) {
  const b = match.ball;
  if (b.mode !== 'free') return;
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  if (speed < 2) return;
  const r = ballRadius(b);
  const Bd = BALANCE.ball.body;
  for (const p of match.players) {
    const s = p.state;
    if (s === 'out' || s === 'down' || s === 'getup' || s === 'launched') continue;
    if (p.id === b.lastTouch && p.reacq > 0) continue;
    if (b.y > p.y + PL.height + r || b.y < p.y - r) continue;
    const dx = b.x - p.x; const dz = b.z - p.z;
    const d = Math.hypot(dx, dz);
    const R = PL.radius + r;
    if (d >= R) continue;
    const nx = d > 1e-6 ? dx / d : -Math.sign(b.vx || 1); const nz = d > 1e-6 ? dz / d : 0;
    const vn = b.vx * nx + b.vz * nz;
    if (vn >= 0) continue;
    b.vx -= (1 + Bd.restitution) * vn * nx; b.vz -= (1 + Bd.restitution) * vn * nz;
    b.vx *= 0.8; b.vz *= 0.8;
    b.x = p.x + nx * (R + 0.01); b.z = p.z + nz * (R + 0.01);
    const block = !!(b.shot && b.shot.team !== p.team);
    emit(match, 'ballBody', { victim: p.id, by: b.lastTouch, x: b.x, y: b.y, z: b.z, speed, block, cls: block ? 'body_block' : null });
    if (block) {
      applyFeel(match, 'body_block', { victim: p.id, ball: true });
      addKi(match, p, KI.shotBlock, 'shotBlock');
      b.shot = null;
    }
    if (speed >= Bd.blockStaggerSpeed && isHittable(match, p) && p.state !== 'special' && !p.isGK) {
      p.poise = Math.max(0, p.poise - Bd.blockPoise);
      p.poiseDelay = CB.poise.regenDelayTicks;
      stagger(match, p, { ticks: Bd.blockHitstun, kx: -nx * 2, kz: -nz * 2, by: b.lastTouch, sub: 'light', from: 'front' });
    }
    b.lastTouch = p.id; b.lastTouchTeam = p.team; b.lastTouchTick = match.simTick; b.noTouch = 0;
    b.pass = null;
    return;
  }
}

export const BALL_HOOKS = Object.freeze({ capture, bodies });

