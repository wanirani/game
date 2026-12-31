// src/sim/actions.js — 선수의 행동 (GDD 4 · 6 · 7장, ARCHITECTURE 5 · 6장, 7장 6 · 10단계).
//# allFunctionsCalledOnLoad
//
//   stepActions(match)     7장 6단계: 선수 id 순서로 선입력 · 명령 → 이동 목표 · 새 행동 · 상태 진행 · 접촉 틱의 킥.
//                          끝에 specials.commitSpecialRequests(match).
//   BALL_HOOKS             7장 10단계의 훅 { capture, bodies } — 받기 · 가로채기 · 골키퍼 손 · 몸에 맞음
//   groundPassSpeed · lobPassSpeed · solveShot    GDD 6.4 · 6.5 의 식 (simtest physics 도 쓴다)
//
// 패스(땅볼 · 강한 · 스루 · 로빙) · 원터치(GDD 6.3 · 6.4) · 받는 선수의 자동 접근, 슛 충전과 발사 · 감아차기, 받기,
// 발리 · 헤딩 · 오버헤드(이상적인 접촉 틱의 타이밍 · 공중 경합), 3연타 · 어깨치기 · 슬라이딩 · 구르기 · 스핀,
// 넘어짐 · 일어나기 · 속박의 진행. 몸싸움(6.2)의 판정은 combat.js, 그 느려짐(slowT)은 여기 drive 가 쓴다.
//
// FOOTBALL2_SPEC 9.2절 0단계: 슛 · 공중 동작은 shoot.js, 같이 쓰는 도우미는 acthelp.js 로 옮겼다(순수 이동). 옮긴 이름 가운데
// 다른 파일이 이 경로로 들여오던 것(solveShot · forceShot · aerialTiming · crossArmable)은 여기서 다시 내보낸다.

import { BALANCE } from '../data/index.js';
import { clamp, wrapAngle, crossed, hyp2, hyp3 } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, modsOf } from './events.js';
import { setState, canAct, addKi, stagger, launch, isHittable } from './players.js';
import { ballGive, ballKick, ballRadius, simulateLaunch, ballCushion, ballLanding, ballDrag, massScale, predictPath } from './physics.js';
import { pitchOf, pitchHazard } from './hazards.js';
import { applyFeel, requestHitStop } from './time.js';
import { abilityOf, atLevel } from '../data/abilities.js';
import { abOf, abLevel, abOnce, abPass, abChasing, chaseRun, chaserOf, pickMove, startMove, tickMove } from './ability.js';
import { strikeDef } from './combat.js';
import { keeperStep, keeperCapture, releaseKeeperKick } from './keeper.js';
import { dramaOf, standing } from './drama.js';
import { onHumanPass, modeOf } from './switching.js';
import { startShotCharge, startShotKick, releaseShot, aftertouch, aerialMeet, mateCross, armable, dropLateAerial, disarm, armedStep, armSteer, aerialNear, startAerial, tickCharge, tickAerial } from './shoot.js';
import { dirOf, yawOf, gauss, isAiControlled, aiDiff, opponentNear, stickOf, aimDir, aimLatched, spendStamina, footFor, footScale, drive, hold, setVel, toFree } from './acthelp.js';

export { solveShot, forceShot, aerialTiming, crossArmable, crossArrive } from './shoot.js';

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
const PRT = DR.protect;
const IC = TR.intercept;
const MT = TR.meet;
const FT = TR.firstTouch;
const HO = BALANCE.drama.hold;
const L = F.halfLength;
// 계약과 다름: GDD 6.3 은 원터치 슛의 세기를 정하지 않았다. 충전 0.5(chargeMaxTicks 의 절반, "낮고 빠른 슛")로 둔다 —
// 충전 없이 최고 속도가 나오는 것은 발리 · 오버헤드뿐이라는 GDD 6.7 을 지킨다.
const PASS_AIM_GAP = 4; // passAim 을 다시 낼 때의 최소 간격(틱)
const ONE_TWO_TICKS = 120; // 원투 사건의 창(틱): 동료가 내 패스를 받은 뒤 2초 (FEEL 1.6)
const ONE_TOUCH_SHOT_HOLD = Math.round(SH.chargeMaxTicks * 0.5);

// ── 필살기 누름 ────────────────────────────────────────────────────────────────

function specialPress(match, p, wantUlt) {
  const sp = modsOf(match).specials;
  const kind = sp.specialKindFor(match, p, wantUlt);
  if (!kind) { emit(match, 'specialDenied', { by: p.id, kind: wantUlt ? 'ultimate' : null, reason: 'none' }); return; }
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

const SLIP_RATE = 1 + 1 / BALANCE.ball.inertia;     // 미끄럼 속도가 주는 빠르기 ÷ slideDecel (physics.js 와 같은 값)

/**
 * d m 앞에 arrive m/s 로 닿는 땅볼의 초속 (상한 없이). 미끄럼 → 구름 물리(FOOTBALL2 3.2)를 닫힌 꼴로 푼다 — 되풀이 없음(AI 가 많이 부른다).
 * 찬 공은 ballKick 의 앞구름 f = clamp(1 − τ · 2.5 · aS / v0, min, max) (τ = kickRoll.skidSec)로 나가므로:
 *   1) 미끄럼 (1 − f) · v0 / (2.5 · aS) 초 동안 감속 a1 = slideDecel + D     2) 그 뒤 구름, 감속 μ = ballFriction + D
 *   (D = 공기저항의 등가 감속 dragDecel · airDrag / airDragStd)
 * f 가 잘리지 않으면 미끄럼은 꼭 τ 초: 구르기 시작 빠르기 w 는 w² + 2μτ·w + (μ·a1·τ² − 2μd − arrive²) = 0, v0 = w + a1·τ.
 * f 가 min · max 로 잘리면 미끄럼 시간이 v0 에 비례(q·v0): v0² = (arrive² + 2μd) / ((1 − a1·q)² + 2μ·(q − ½·a1·q²)).
 * 받는 자리가 미끄럼 구간 안이면 v0 = √(arrive² + 2·a1·d).
 */
export function groundPassLaunch(match, d, arrive) {
  const pitch = pitchOf(match);
  // 공기저항 a = k·v² 은 빠를수록 크다: 먼저 등가 감속 dragDecel 로 풀고, 그 초속과 도착 빠르기의 v² 평균으로 한 번 더 푼다
  // (긴 패스가 겨냥보다 1.5 m/s 넘게 느리게 닿던 것 — 흙 · 모래의 20 m)
  const k = ballDrag(match);                       // 공 성격의 drag 를 넣은 값 (FOOTBALL2 6.2 — 무거운 공도 패스가 짧게 떨어지지 않게)
  const v1 = launchWith(pitch, d, arrive, PS.ground.dragDecel * (k / BALANCE.ball.airDragStd));
  return launchWith(pitch, d, arrive, k * 0.5 * (v1 * v1 + arrive * arrive));
}

function launchWith(pitch, d, arrive, drag) {
  const KR = BALANCE.ball.kickRoll;
  const mu = pitch.ballFriction + drag;
  const aS = pitch.physics.slideDecel;
  const a1 = aS + drag;
  const tau = KR.skidSec;
  const base = arrive * arrive + 2 * mu * d;
  const w = -mu * tau + Math.sqrt(Math.max(0, mu * mu * tau * tau - mu * a1 * tau * tau + base));
  let v0 = w + a1 * tau;
  const f = 1 - (tau * SLIP_RATE * aS) / v0;
  if (f >= KR.min && f <= KR.max) {
    if (w < arrive) v0 = Math.sqrt(arrive * arrive + 2 * a1 * d);
    return v0;
  }
  const q = (1 - (f < KR.min ? KR.min : KR.max)) / (SLIP_RATE * aS);         // 미끄럼 시간 = q · v0
  const c = 1 - a1 * q;
  v0 = Math.sqrt(base / (c * c + 2 * mu * (q - 0.5 * a1 * q * q)));
  if (v0 * c < arrive) v0 = Math.sqrt(arrive * arrive + 2 * a1 * d);
  return v0;
}

/**
 * 받는 발밑에 arrive m/s 로 닿는 땅볼의 초속. passMax 는 그 선수의 최고. (ai/field.js · shoot.js 도 부른다 — 이름과 인자는 그대로.)
 * 패스의 '무게'(도착 빠르기 · 상한)는 부르는 쪽이 arrive · passMax 로 정한다. 초속을 직접 고르려면 groundPassLaunch(상한 없음).
 */
export function groundPassSpeed(match, d, arrive, passMax) {
  return clamp(groundPassLaunch(match, d, arrive), PS.ground.speedMin, passMax);
}

/** 로빙의 초속: (1 + c·k·d)·√(g·d / sin 2θ), 상한 lob.speedMax ÷ √공 무게 (FOOTBALL2 6.2 — 걷어내기도 이 식을 쓴다). */
export function lobPassSpeed(match, d, theta) {
  const pitch = pitchOf(match);
  const v = (1 + PS.lob.dragCompPerDist * ballDrag(match) * d) * Math.sqrt((pitch.gravity * d) / Math.sin(2 * theta));
  return Math.min(v, PS.lob.speedMax / massScale(match));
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out') continue;
    const d = hyp2(o.x - x, o.z - z);
    if (d < best) best = d;
  }
  return best;
}

/**
 * 패스 길의 위험 (GAMEPLAY_SPEC §3.1): 1 = 상대가 길(p → (tx,tz)) 옆 laneHalfWidth 안 · 0.8·거리 앞, 0.5 = 상대가 공보다 먼저 길에 닿는다, 0 = 빔.
 * ballSpeed 는 공의 대략 평균 빠르기. 차는 선수 곁(trap.intercept.nearKicker.radius)의 상대는 세지 않는다 — 그 패스를 건드리지 못한다(nearLock).
 */
function laneRisk(match, p, tx, tz, ballSpeed) {
  const dx = tx - p.x; const dz = tz - p.z;
  const len = hyp2(dx, dz) || 1e-6;
  const ux = dx / len; const uz = dz / len;
  let risk = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - p.x; const rz = o.z - p.z;
    if (hyp2(rx, rz) <= IC.nearKicker.radius) continue;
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

/** 점 (x, z) 에 상대가 발을 대는 가장 이른 시간(초): (거리 − 받는 반경) / oppRunSpeed. 넘어진 상대는 뺀다. */
function oppArrive(match, team, x, z) {
  let best = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    const t = Math.max(0, hyp2(o.x - x, o.z - z) - TR.radius) / PT.oppRunSpeed;
    if (t < best) best = t;
  }
  return best;
}

/** 서 있는 상대가 점 (x, z) 의 r m 안까지 가는 가장 이른 시간(초), 제 달리기로 (PLAY3 부록 B.5 의 oppT). */
function oppRunTime(match, team, x, z, r) {
  let best = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out' || o.state === 'down' || o.state === 'launched') continue;
    const t = Math.max(0, hyp2(o.x - x, o.z - z) - r) / Math.max(1, o.d.runSpeed);
    if (t < best) best = t;
  }
  return best;
}

const DK = PS.dink;

/**
 * 띄워 넘길 상대 (FOOTBALL2 2.10 의 2번): (bx, bz) → (tx, tz) 의 땅볼 줄 옆 dink.laneHalf m 안 · 앞 minAlong…pressRadius m 에 서 있는 상대 가운데
 * 가장 가까운 선수까지의 거리(줄 방향 m). 없으면 0. 넘어진 상대는 뺀다(공이 위로 지나간다).
 */
function dinkBlock(match, team, bx, bz, tx, tz) {
  const dx = tx - bx; const dz = tz - bz;
  const len = hyp2(dx, dz);
  if (len < DK.minDist || len > DK.maxDist) return 0;
  const ux = dx / len; const uz = dz / len;
  const lim = Math.min(DK.pressRadius, len - DK.minAlong);
  let sb = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    const rx = o.x - bx; const rz = o.z - bz;
    if (hyp2(rx, rz) <= IC.nearKicker.radius) continue;       // 곁에 붙은 상대는 이 패스를 못 건드린다 (nearLock) — 땅볼 그대로
    const along = rx * ux + rz * uz;
    if (along < DK.minAlong || along > lim) continue;
    if (Math.abs(rx * uz - rz * ux) > DK.laneHalf) continue;
    if (sb === 0 || along < sb) sb = along;
  }
  return sb;
}

/**
 * 받는 선수 고르기 (사람, GAMEPLAY_SPEC §3.1 · FOOTBALL2 2.10 · 부록 B.2). AI 는 cmd.passTo 를 쓴다. o = { cone, coneMax, minDist, maxDist, air } (없으면 pass.target).
 * 스틱(중립이면 몸 방향)에서 coneMax 를 넘는 동료는 고르지 않는다. 스틱 ±snapAngle 안의 동료가 있으면 그중 각 + snapDistWeight·거리가 가장 작은 선수.
 * 아니면 각 · 거리 · 길 위험 · 붙은 상대 · 상대가 먼저 닿음(reachWeight)의 점수가 가장 낮은 선수 — 길이 열린 동료가 먼저다.
 * 고른 동료의 길에 상대가 먼저 닿을 수 있고(위험 > widenRisk[1]) 스틱 ±widenCone 안에 길이 빈(위험 < widenRisk[1]) · widenMinDist m 넘는 동료가
 * 있으면 그쪽. 길에 상대가 서 있으면(위험 > widenRisk[0]) ±fallbackCone 안의 길이 빈 동료, 없으면 길에 선 상대가 없는 동료까지 본다
 * (아무도 없을 때만 releasePass 의 dink 가 띄워 넘긴다). 우리 골키퍼는 우리 진영에서 스틱이 뚜렷이 뒤를 향할 때만.
 * coneMax 안에 아무도 없으면 ±fallbackCone 안에서 점수가 가장 낮은 동료 (땅볼 · 강한 패스만 — 띄우는 공 · 원뿔을 준 호출은 그대로).
 * 그도 없으면 null (빈 곳 패스).
 *
 * 사람이 조종하는 선수의 땅볼(air 아님)은 스틱을 가장 먼저 본다 (PLAY3 2.1, pass.target.human): 스틱 ±near 안 필드 동료의 지금 자리로
 * 각(도) + distW·거리 + laneW·길 위험 + (closeDist 안이면 closePenalty) 가 가장 작은 동료. 그 길에 상대가 서 있으면(위험 > wideRisk) ±widenCone 안의
 * 길이 빈 동료로. ±near 안에 아무도 없을 때만 위의 규칙이다. 컴퓨터 팀과 AI 동료의 패스는 위의 규칙 그대로.
 */
export function pickReceiver(match, p, o) {
  const forced = validPassTo(match, p);
  if (forced) return forced;
  const a = (o && o.aim) || aimDir(p);
  const ay = yawOf(a.x, a.z);
  const cone = o && o.cone !== undefined ? o.cone : PT.cone;
  const coneMax = o && o.coneMax !== undefined ? o.coneMax : PT.coneMax;
  const minD = o && o.minDist !== undefined ? o.minDist : PT.minDist;
  const maxD = o && o.maxDist !== undefined ? o.maxDist : PT.maxDist;
  const air = !!(o && o.air);
  const laneW = air ? PT.laneWeightAir : PT.laneWeight;
  // 길이 빈 동료로 넓히는 것은 땅볼(짧게 누름)만: 길게 누름(strict)은 막힌 길을 넘기는 로빙 · 스루를 고르려는 것이라 스틱이 가리킨 동료 그대로
  const widen = !air && !(o && (o.coneMax !== undefined || o.strict));
  const wide = widen ? Math.max(coneMax, PT.widenCone, PT.fallbackCone) : coneMax;
  const gkOk = p.x * dirOf(p.team) < 0 && a.x * dirOf(p.team) <= -PT.gkStickBack;
  let best = null; let bestScore = Infinity; let bestRisk = 0;
  let snap = null; let snapScore = Infinity; let snapRisk = 0;
  let alt = null; let altScore = Infinity;       // 길이 빈 동료 (위험 < widenRisk[1]) — ±widenCone 안
  let alt2 = null; let alt2Score = Infinity;     // 길이 빈 동료 — ±fallbackCone 안
  let alt3 = null; let alt3Score = Infinity;     // 길에 선 상대는 없는 동료 (위험 ≤ widenRisk[0]) — ±fallbackCone 안
  let far = null; let farScore = Infinity;
  let gk = null; let gkScore = Infinity;
  let inCone = false;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== p.team || q.id === p.id || q.state === 'out') continue;
    const d0 = hyp2(q.x - p.x, q.z - p.z);
    if (d0 < minD || d0 > maxD) continue;
    const lead = Math.min(PT.leadMaxSec, d0 / 12);
    const px = q.x + q.vx * lead; const pz = q.z + q.vz * lead;
    const ang = Math.abs(wrapAngle(yawOf(px - p.x, pz - p.z) - ay));
    if (ang > wide) continue;
    const d = hyp2(px - p.x, pz - p.z);
    const risk = laneRisk(match, p, px, pz, PT.reachBallSpeed);
    const mark = Math.max(0, (PT.markRadius - nearestOppDist(match, p.team, px, pz)) / PT.markRadius);
    // 받는 발밑에 상대가 공보다 safeMargin 초 넘게 늦지 않으면 감점 (늦을수록 줄어든다)
    const reach = air ? 0 : PT.reachWeight * clamp(1 - (oppArrive(match, p.team, px, pz) - d / PT.reachBallSpeed) / PT.safeMargin, 0, 1);
    const score = PT.angleWeight * Math.min(ang, cone) / cone + PT.outerWeight * Math.max(0, ang - cone) / cone
      + PT.distWeight * d + laneW * risk + PT.markWeight * mark + reach;
    if (q.isGK) {
      if (ang <= PT.gkBackCone && gkOk) { gk = q; gkScore = score; }
      continue;
    }
    if (widen && risk <= PT.widenRisk[0] && d >= PT.widenMinDist) {
      if (risk < PT.widenRisk[1]) {
        if (ang <= PT.widenCone && (score < altScore - 1e-9 || (Math.abs(score - altScore) <= 1e-9 && q.id < alt.id))) { alt = q; altScore = score; }
        if (score < alt2Score - 1e-9 || (Math.abs(score - alt2Score) <= 1e-9 && q.id < alt2.id)) { alt2 = q; alt2Score = score; }
      }
      if (score < alt3Score - 1e-9 || (Math.abs(score - alt3Score) <= 1e-9 && q.id < alt3.id)) { alt3 = q; alt3Score = score; }
    }
    if (ang > coneMax) {
      // 원뿔 밖(±fallbackCone 까지): 원뿔 안에 아무도 없을 때만 쓰는 후보 — 빈 곳으로 차는 것보다 가장 가까운 방향의 동료에게
      if (score < farScore - 1e-9 || (Math.abs(score - farScore) <= 1e-9 && q.id < far.id)) { far = q; farScore = score; }
      continue;
    }
    if (ang <= cone) inCone = true;
    // 스틱 ±snapAngle 안: 각 + snapDistWeight·거리가 가장 작은 선수 (한 줄에 선 두 동료면 앞의 동료 — 차는 동안 몇 걸음 걸어도 가까운 동료의 각만 크게 바뀐다)
    const ss = ang + PT.snapDistWeight * d;
    if (ang <= PT.snapAngle && (ss < snapScore - 1e-9 || (Math.abs(ss - snapScore) <= 1e-9 && q.id < snap.id))) { snap = q; snapScore = ss; snapRisk = risk; }
    if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && q.id < best.id)) { best = q; bestScore = score; bestRisk = risk; }
  }
  if (p.ctrl >= 0 && !air) {
    const near = stickReceiver(match, p, ay, minD, maxD, widen);
    if (near) return near;
  }
  let pick = snap; let risk = snapRisk;
  if (!pick) {
    if (gk && !inCone && gkScore < bestScore) return gk;
    pick = best; risk = bestRisk;
  }
  if (!pick) return far;
  // 상대가 먼저 닿을 수 있는 길(위험 > widenRisk[1]): ±widenCone 안의 길이 빈 동료에게.
  // 상대가 서 있는 길(위험 > widenRisk[0]): 그도 없으면 ±fallbackCone 안의 길이 빈 동료, 그도 없으면 길에 선 상대가 없는 동료에게.
  if (risk > PT.widenRisk[1] && alt && alt !== pick) return alt;
  if (risk > PT.widenRisk[0]) { const open = alt2 || alt3; if (open && open !== pick) return open; }
  return pick;
}

const HT = PT.human;
const DEG = 180 / Math.PI;

/** 사람의 땅볼: 스틱(방향각 ay) 이 가리키는 동료 (pickReceiver 의 설명). 없으면 null. widen = 막힌 길이면 ±wide 안의 길이 빈 동료로 바꾸는가. */
function stickReceiver(match, p, ay, minD, maxD, widen) {
  let best = null; let bestS = Infinity; let bestRisk = 0;
  let open = null; let openS = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out') continue;
    const lead = HT.lead;
    const px = q.x + q.vx * lead; const pz = q.z + q.vz * lead;
    const d = hyp2(px - p.x, pz - p.z);
    if (d < minD || d > maxD) continue;
    const ang = Math.abs(wrapAngle(yawOf(px - p.x, pz - p.z) - ay));
    if (ang > HT.wide) continue;
    const risk = laneRisk(match, p, px, pz, PT.reachBallSpeed);
    const s = ang * DEG + HT.distW * d + HT.laneW * risk + (d < HT.closeDist ? HT.closePenalty : 0);
    if (ang <= HT.near && s < bestS - 1e-9) { best = q; bestS = s; bestRisk = risk; }
    if (risk < HT.wideRisk && s < openS - 1e-9) { open = q; openS = s; }
  }
  return best && widen && bestRisk > HT.wideRisk && open ? open : best;
}

/**
 * 누른 틱에 고른 동료를 기억한다 (PLAY3 2.1 의 잠금). 톡 누르는 사이에 방향키 하나를 먼저 떼어 대상이 바뀌지 않게 한다.
 * core.pl 의 칸: lkTo 고른 동료(없으면 −1), lkX · lkZ 그때의 조준, lkK 누른 단추의 갈래('s' 땅볼 · 'a' 로빙).
 */
export function lockReceiver(pl, k, q, aim) {
  pl.lkK = k; pl.lkTo = q ? q.id : -1; pl.lkX = aim.x; pl.lkZ = aim.z;
}

/** 잠근 동료: 같은 단추이고 조준이 lockTurn 넘게 돌아가지 않았고 그 동료가 서 있으면 그 선수, 아니면 null. */
export function lockedReceiver(match, p, pl, k, aim) {
  if (p.ctrl < 0 || pl.lkK !== k || !(pl.lkTo >= 0)) return null;
  if (aim.x * pl.lkX + aim.z * pl.lkZ < Math.cos(HT.lockTurn)) return null;
  const q = match.players[pl.lkTo];
  if (q.team !== p.team || q.id === p.id || q.state === 'out' || q.state === 'down' || q.state === 'getup' || q.state === 'launched') return null;
  return q;
}

/** 지금 스틱으로 짧은 패스를 누르면(누르고 있으면 떼면) 갈 동료의 id. 없으면 −1 — hint.passTo 가 쓴다. */
export function passTargetId(match, p) {
  const pl = match.core.pl[p.id];
  if (p.state === 'kick' && p.act && !p.act.done && Number.isInteger(p.act.to)) return p.act.to;
  const aim = aimLatched(match, p, 1);
  const x = match.core.hx && match.core.hx[p.ctrl];
  const held = p.hold.a > 0 || (!!x && x.pid === p.id && x.a === 1);      // x.a === 1: 축구게임식의 S 를 누르고 있음 (input.js M_ACT)
  const q = (held && lockedReceiver(match, p, pl, 's', aim)) || pickReceiver(match, p, { aim });
  return q ? q.id : -1;
}

function laneBlocked(match, p, tx, tz, halfWidth, maxAlong) {
  const dx = tx - p.x; const dz = tz - p.z;
  const len = hyp2(dx, dz) || 1e-6;
  const ux = dx / len; const uz = dz / len;
  const lim = Math.min(len, maxAlong);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === q.team || o.state === 'out') continue;
    const ahead = (o.x - q.x) * d;
    if (ahead > 0 && ahead < PS.auto.throughSpace && Math.abs(o.z - q.z) < PS.auto.throughSpace * 0.6) return false;
  }
  return true;
}

function passKind(match, p, q, holdTicks) {
  if (!q) return holdTicks >= IN.passHoldTicks ? 'through' : 'ground';
  if (holdTicks < IN.passHoldTicks) return 'ground';
  const d = hyp2(q.x - p.x, q.z - p.z);
  const lob = (laneBlocked(match, p, q.x, q.z, PS.auto.laneHalfWidth, 99) || d >= PS.auto.lobDistance) && d >= PS.lob.minDist;
  if (lob) return 'lob';
  // 스루(받는 선수 앞 빈 곳으로 앞세운 공)는 앞으로 주는 패스만 — 뒤 · 옆의 동료에게 길게 누르면 그 발밑으로 강한 패스 (되돌리기 · 백패스)
  if ((q.x - p.x) * dirOf(p.team) >= PS.through.minForward && spaceAhead(match, q)) return 'through';
  return 'firm';
}

// ── 사람의 스루 · 로빙이 떨어질 자리 (PLAY3 2.1 · 부록 B.5) ──────────────────────

const TS = PS.through.human;
const LS = PS.lob.human;
const SPOT = { x: 0, z: 0, s: 0, th: 0 };

/** 스루: 받을 동료 q 의 앞(달리는 쪽, 아니면 공격 방향) ahead m 가운데 동료가 상대보다 먼저 닿을 여유가 가장 큰 곳을 SPOT 에. */
function throughSpot(match, p, q) {
  const b = match.ball;
  const dir = dirOf(p.team);
  const arrive = PS.through.arriveSpeed;
  const sp = hyp2(q.vx, q.vz);
  const run = sp > PS.through.runMinSpeed && (q.vx * dir) / sp >= PS.through.runMinDot;
  const ex = run ? q.vx / sp : dir; const ez = run ? q.vz / sp : 0;
  SPOT.s = -Infinity; SPOT.x = q.x; SPOT.z = q.z;
  for (const ld of TS.ahead) {
    const x = clamp(q.x + ex * ld, -L + 1.5, L - 1.5);
    const z = clamp(q.z + ez * ld, -F.halfWidth + 1.2, F.halfWidth - 1.2);
    const d = Math.max(1, hyp2(x - b.x, z - b.z));
    const Tb = d / Math.max(1, (groundPassSpeed(match, d, arrive, p.d.passMax) + arrive) / 2);
    const tq = Math.max(0, hyp2(q.x - x, q.z - z) - TR.rv.slack) / q.d.runSpeed + TR.rv.react;
    const td = oppRunTime(match, p.team, x, z, 0.5) + TS.margin;
    const s = Math.min(Tb - tq + TS.slack, td - Math.max(tq, Tb), TS.cap) - TS.laneW * laneRisk(match, p, x, z, PT.reachBallSpeed) + TS.aheadW * ld;
    if (s > SPOT.s + 1e-9) { SPOT.s = s; SPOT.x = x; SPOT.z = z; }
  }
  return SPOT;
}

const LOB_SPOTS = 7;

/** 로빙: 받을 동료 q 곁의 일곱 자리 가운데 공 · 동료 · 상대의 여유가 가장 큰 곳을 SPOT 에 (th = 그 자리로 띄우는 각). 없으면 null. */
function lobSpot(match, p, q) {
  const b = match.ball;
  const g = pitchOf(match).gravity;
  const dir = dirOf(p.team);
  let ux = dir; let uz = 0; let od = Infinity;          // u = 가장 가까운 상대에게서 멀어지는 쪽
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const d = hyp2(o.x - q.x, o.z - q.z);
    if (d < od) { od = d; if (d > 0.01) { ux = (q.x - o.x) / d; uz = (q.z - o.z) / d; } }
  }
  let found = false;
  SPOT.s = -Infinity;
  for (let i = 0; i < LOB_SPOTS; i++) {
    let x; let z;
    switch (i) {
      case 0: x = q.x + q.vx * 0.3; z = q.z + q.vz * 0.3; break;
      case 1: x = q.x + q.vx * 0.8; z = q.z + q.vz * 0.8; break;
      case 2: x = q.x + ux * 2.5; z = q.z + uz * 2.5; break;
      case 3: x = q.x + ux * 5; z = q.z + uz * 5; break;
      case 4: x = q.x + dir * 3; z = q.z; break;
      case 5: x = q.x + dir * 2; z = q.z + 2.5; break;
      default: x = q.x + dir * 2; z = q.z - 2.5;
    }
    x = clamp(x, -L + 1.5, L - 1.5); z = clamp(z, -F.halfWidth + 1.5, F.halfWidth - 1.5);
    const d = hyp2(x - b.x, z - b.z);
    if (d < LS.dist[0]) continue;
    const th = lobAngle(match, p, b, x, z, d);
    const T = (2 * lobPassSpeed(match, d, th) * Math.sin(th)) / g;
    const tq = Math.max(0, hyp2(q.x - x, q.z - z) - LS.reach) / q.d.runSpeed + 0.1;
    if (tq > T + 0.2) continue;
    const td = oppRunTime(match, p.team, x, z, 0.8) + LS.margin;
    const s = Math.min(T - tq + LS.slack, td - tq, LS.cap);
    if (s > SPOT.s + 1e-9) { SPOT.s = s; SPOT.x = x; SPOT.z = z; SPOT.th = th; found = true; }
  }
  return found ? SPOT : null;
}

/** 사람의 로빙을 받을 동료: 스틱 ±cones[0], 없으면 ±cones[1] · dist m 안에서 (자리의 여유 − angW·각) 이 가장 큰 선수. 없으면 null. */
export function lobReceiver(match, p, aim) {
  const ay = yawOf(aim.x, aim.z);
  for (const cone of LS.cones) {
    let best = null; let bestS = -Infinity;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
      if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out' || q.state === 'down' || q.state === 'launched') continue;
      const d = hyp2(q.x - p.x, q.z - p.z);
      if (d < LS.dist[0] || d > LS.dist[1]) continue;
      const ang = Math.abs(wrapAngle(yawOf(q.x - p.x, q.z - p.z) - ay));
      if (ang > cone) continue;
      const c = lobSpot(match, p, q);
      const s = (c ? c.s : -1) - LS.angW * ang * DEG;
      if (s > bestS + 1e-9) { best = q; bestS = s; }
    }
    if (best) return best;
  }
  return null;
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
 * 단 스틱이 상자 밖 동료를 똑바로(±snapAngle) 가리키면 그 동료에게 보통 긴 패스. 사람의 받는 동료는 bestCross 가 고른다.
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
  // PLAY3 2.5: 상자 안에 서 있는 동료가 있으면 스틱이 터치라인을 따라가도 크로스 (상자 밖 동료를 똑바로 가리킬 때만 아래의 긴 패스)
  const at = !qIn && q && Math.abs(wrapAngle(yawOf(q.x - p.x, q.z - p.z) - yawOf(a.x, a.z))) <= PT.snapAngle;
  const human = p.ctrl >= 0;
  const h = human ? bestCross(match, p) : null;
  const to = h ? h.q : qIn ? q : null;
  // N3: 상자로 달려드는 중이라도 제때 닿을 동료(h)가 있고 스틱이 앞쪽이면 같다
  if (human && !at && (mateInBox(match, p) || (h && a.x * dirOf(p.team) > 0))) return { q: to, off };
  // FOOTBALL2 2.10 의 4번: 크로스 구역에서 길게 누르고 스틱이 골문 쪽 ±goalCone 안이면 언제나 크로스 (줄에 선 동료에게 땅볼 스루가 나가지 않는다)
  if (aim && aim.stick && Math.abs(wrapAngle(yawOf(a.x, a.z) - yawOf(L * dirOf(p.team) - p.x, -p.z))) <= CR.goalCone) return { q: to, off };
  if (!qIn) {
    if (Math.abs(off) > CR.aimCone) return null;
    if (at) return null;
  }
  return { q: to, off };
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
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_]; if (q.team === p.team && q.id !== p.id && !q.isGK && q.state !== 'out' && hyp2(q.x - t.x, q.z - t.z) <= CR.autoMateRadius) { mate = true; break; } }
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
    const reach = o.isGK ? P.gkReach : P.headReach;
    const t = Math.max(0, hyp2(o.x - x, o.z - z) - reach) / Math.max(1, o.d.runSpeed);
    if (t < best) best = t;
  }
  return best;
}

const CROSS_ZONES = ['near', 'far', 'spot'];

/** 서 있는 필드 동료인가 (나갔거나 쓰러지거나 떠 있거나 일어나는 중이면 아니다). */
function standingMate(p, q) {
  return q.team === p.team && q.id !== p.id && !q.isGK && q.state !== 'out' && q.state !== 'down' && q.state !== 'getup' && q.state !== 'launched';
}

/** 상자 안에 서 있는 동료가 있는가: 사람은 스틱이 터치라인을 따라가고 있어도 크로스가 된다 (PLAY3 2.5). */
export function mateInBox(match, p) {
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_]; if (standingMate(p, q) && inBoxArea(q)) return true; }
  return false;
}

/**
 * 사람의 크로스 (PLAY3 2.5, 부록 B.2): 받을 동료와 떨어질 자리를 함께 고른다. 후보 = 서 있는 필드 동료 × (그가 달려가는 자리 · 가까운 골대 · 먼 골대 · 페널티 지점).
 * 동료가 공보다 먼저, 상대보다 먼저 닿는 여유가 가장 큰 짝 { q, x, z }. 제때 닿을 짝이 하나도 없으면 null (그때만 옛 구역 규칙).
 */
export function bestCross(match, p) {
  const b = match.ball;
  const P = CR.pick; const H = CR.human.best;
  const g = Math.sqrt(BALANCE.ball.gravityStd / Math.max(1, pitchOf(match).gravity));
  const gx = L * dirOf(p.team);
  let best = null; let bestS = -Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (!standingMate(p, q)) continue;
    for (let k = -1; k < CROSS_ZONES.length; k++) {
      let c;
      if (k < 0) c = clampCross(p, q.x + q.vx * H.lead, q.z + q.vz * H.lead);
      else { const t = CR.targets[CROSS_ZONES[k]]; const w = crossPoint(p, t.x, t.z); c = clampCross(p, w.x, w.z); }
      const d = hyp2(c.x - b.x, c.z - b.z);
      if (d < H.minDist) continue;
      const T = clamp(CR.flight.base + CR.flight.perM * d, CR.flight.min, CR.flight.max) * g;
      const tq = Math.max(0, hyp2(q.x - c.x, q.z - c.z) - P.headReach) / Math.max(1, q.d.runSpeed) + H.react;
      if (tq > T + H.late) continue;
      const td = oppReachTime(match, p.team, c.x, c.z) + H.oppReact;
      const sc = Math.min(T - tq + P.ballSlack, td - tq, H.cap) - H.farCost * Math.max(0, hyp2(gx - c.x, c.z) - H.farFrom);
      if (sc > bestS + 1e-9) { bestS = sc; best = { q, x: c.x, z: c.z }; }
    }
  }
  return best;
}

const AIR_PATH = [];
const AIR_KEY = { match: null, tick: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, n: 0 };

/**
 * 날아오는 크로스를 p 가 만날 자리 (PLAY3 2.5): 내려오는 공이 머리 높이(human.meet.yMax) 아래로 온 뒤, 뛰어가서 spare 틱 먼저 닿는 첫 자리.
 * 그런 자리가 없으면 가장 덜 늦는 자리. { t(틱), x, y, z } 또는 null (공이 이미 땅에 가깝다).
 */
export function airMeet(match, p) {
  const b = match.ball; const M = CR.human.meet; const K = AIR_KEY;
  if (!(K.match === match && K.tick === match.simTick && K.x === b.x && K.y === b.y && K.z === b.z && K.vx === b.vx && K.vy === b.vy && K.vz === b.vz)) {
    K.match = match; K.tick = match.simTick; K.x = b.x; K.y = b.y; K.z = b.z; K.vx = b.vx; K.vy = b.vy; K.vz = b.vz;
    K.n = predictPath(match, M.ticks, 2, AIR_PATH);
  }
  let best = null; let bestL = Infinity; let falling = b.vy <= 0; let py = b.y;
  for (let k = 0; k < K.n; k++) {
    const q = AIR_PATH[k];
    if (q.y < py) falling = true;
    py = q.y;
    if (!falling || q.y > M.yMax) continue;
    if (q.y < M.yMin) break;
    const late = (Math.max(0, hyp2(q.x - p.x, q.z - p.z) - M.slack) / p.d.sprintSpeed) * 60 + M.spare - q.t;
    if (late < bestL) { bestL = late; best = q; }
    if (late <= 0) break;
  }
  return best ? { t: best.t, x: best.x, y: best.y, z: best.z } : null;
}

/**
 * 크로스의 떨어지는 점 (차는 틱의 계산). 받는 동료가 있으면 그의 달리는 자리(사람이 조종을 넘겨받으면 거의 멈추므로 짧은 앞섬)와
 * 세 구역 가운데 "동료가 공보다 먼저, 상대보다 먼저" 닿는 여유가 가장 큰 곳 (§3.5 의 1번에 수비를 넣었다).
 */
function crossTarget(match, p, a) {
  const b = match.ball;
  // 사람: 차는 틱의 자리로 받을 동료와 자리를 다시 함께 고른다 (PLAY3 2.5)
  if (a.human) { const c = bestCross(match, p); if (c) { a.to = c.q.id; return c; } }
  if (a.to >= 0) {
    const q = match.players[a.to];
    const P = CR.pick;
    const d = hyp2(q.x - b.x, q.z - b.z);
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
      const dq = Math.max(0, hyp2(q.x - c.x, q.z - c.z) - P.headReach);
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
  const g = pitch.gravity; const k = ballDrag(match);
  const t = crossTarget(match, p, a);
  const hStar = CR.arriveHeight;
  const d = Math.max(1, hyp2(t.x - b.x, t.z - b.z));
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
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
      const dd = Math.max(0.5, hyp2(dx, dz));
      const vh = k * dd < 1e-4 ? dd / T : (Math.exp(k * dd) - 1) / (k * T);
      vx = (dx / dd) * vh; vz = (dz / dd) * vh;
      if (i === CR.solveIters) break;
      LAUNCH.x = b.x; LAUNCH.y = y0; LAUNCH.z = b.z; LAUNCH.vx = vx; LAUNCH.vy = vy; LAUNCH.vz = vz; LAUNCH.wx = 0; LAUNCH.wy = wy; LAUNCH.wz = 0;
      simulateLaunch(match, LAUNCH, ticks, SIM);
      aimX += t.x - SIM.x; aimZ += t.z - SIM.z;
      vy -= (SIM.y - hStar) / T;
    }
    if (sb === Infinity || T >= Tmax - 1e-6) break;
    const tb = sb / Math.max(1, hyp2(vx, vz));
    if (y0 + vy * tb - 0.5 * g * tb * tb >= CR.lift.height) break;
    T = Math.min(Tmax, T + CR.lift.step * gScale);
  }
  let sp = hyp3(vx, vy, vz);
  if (sp > CR.speedMax) { const s = CR.speedMax / sp; vx *= s; vy *= s; vz *= s; sp = CR.speedMax; }
  // 처음 몇 m (FOOTBALL2 7.3): clearNear.radius 안 앞 수비 자리에서 공 높이가 height 아래면 발사각을 올린다 (최대 maxExtraDeg)
  {
    const N = CR.clearNear;
    const hz0 = Math.max(1, hyp2(vx, vz));
    let need = 0;
    for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
      if (o.team === p.team || o.state === 'out' || o.state === 'down' || o.state === 'getup' || o.state === 'launched') continue;
      const rx = o.x - b.x; const rz = o.z - b.z;
      const along = (rx * vx + rz * vz) / hz0;
      if (along <= 0.3 || along > N.radius) continue;
      if (Math.abs(rx * vz - rz * vx) / hz0 > N.lateral) continue;
      const tb = along / hz0;
      const want = (N.height - y0 + 0.5 * g * tb * tb) / tb;
      if (want > vy && want > need) need = want;
    }
    if (need > 0) vy = Math.min(need, hz0 * Math.tan(Math.atan2(vy, hz0) + N.maxExtraDeg * Math.PI / 180));
  }
  // 오차
  const E = CR.error;
  let sd = (10 - p.stats.pass) * E.perStat;
  if (opponentNear(match, p, PS.error.pressureRadius)) sd += E.pressure;
  if (Math.abs(wrapAngle(yawOf(vx, vz) - p.yaw)) > Math.PI / 2) sd += E.turned;
  if (p.d.own) sd *= p.d.own.passMul;
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).passError;
  const err = gauss(match.rng.sim) * sd;
  const vyErr = gauss(match.rng.sim) * E.heightSd / T;
  const hz = hyp2(vx, vz);
  const ang = yawOf(vx, vz) + err;
  const ux = Math.sin(ang); const uz = Math.cos(ang);
  const foot = footFor(p, ux, uz);
  a.foot = foot; a.tx = t.x; a.tz = t.z;
  ballKick(match, p, { x: ux * hz, y: vy + vyErr, z: uz * hz }, { x: 0, y: wy, z: 0 }, { kind: 'lob', foot, cls: 'kick_pass', mag: null });
  b.pass = { from: p.id, to: a.to, kind: 'cross', tick: match.simTick, oneTouch: false, tx: t.x, tz: t.z, ty: hStar, arrive: match.simTick + ticks, kickX: b.x, kickZ: b.z, kickTick: match.simTick, near: nearMask(match, p.team, b.x, b.z) };
  emit(match, 'pass', { by: p.id, to: a.to, kind: 'cross', x: b.x, y: b.y, z: b.z, tx: t.x, tz: t.z, speed: hyp3(b.vx, b.vy, b.vz), oneTouch: false });
  emit(match, 'crossAim', { by: p.id, to: a.to, x: t.x, z: t.z, ticks });   // 떨어질 자리 표시 (PLAY3 4.2)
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
  // 사람: 누른 틱에 고른 동료를 그대로 (잠금 — lockReceiver 는 passAimWatch 가 누른 틱에 부른다)
  const q = lockedReceiver(match, p, match.core.pl[p.id], 's', aim) || pickReceiver(match, p, { aim, strict: holdTicks >= IN.passHoldTicks });
  return { q, kind: passKind(match, p, q, holdTicks), cross: false, zone: '', aim };
}

function passAct(p, plan, contact, oneTouch) {
  const a = plan.aim || aimDir(p);
  const q = plan.q;
  const far = plan.kind === 'through' || plan.kind === 'lob' ? PS.space.longDist : PS.space.shortDist;
  const act = { foot: 'R', contact, done: false, charge: 0, perfect: false, to: q ? q.id : -1, tx: q ? q.x : p.x + a.x * far, ty: 0, tz: q ? q.z : p.z + a.z * far, ax: a.x, az: a.z };
  if (plan.cross) { act.cross = true; act.zone = plan.zone; }
  if (oneTouch) act.oneTouch = true;
  if (p.ctrl >= 0) act.human = true;          // 사람이 누른 패스: 스루 · 로빙의 자리를 throughSpot · lobSpot 으로 (releasePass)
  return act;
}

function startPass(match, p, holdTicks) {
  const plan = planPass(match, p, holdTicks);
  match.core.pl[p.id].lkK = '';
  const act = passAct(p, plan, PS.startupTicks, false);
  setState(match, p, 'kick', { sub: plan.kind, len: PS.startupTicks + PS.recoveryTicks, act });
}

/**
 * 지금 이 패스를 건드리지 못하는 선수의 비트 (2.6절): 찬 순간 차는 선수 곁(nearKicker.radius)에 있던 상대는 공이 그 원을 nearKicker.clear m 넘게
 * 벗어날 때까지(길어야 nearKicker.ticks 틱) 받지도 몸으로 막지도 못한다 — 붙은 수비는 패스를 끊지 못하고, 패스 길은 떨어져 있는 수비가 끊는다.
 */
function nearLock(match, b) {
  const pass = b.pass;
  if (!pass || !pass.near || match.simTick - pass.kickTick >= IC.nearKicker.ticks) return 0;
  return hyp2(b.x - pass.kickX, b.z - pass.kickZ) < IC.nearKicker.radius + IC.nearKicker.clear ? pass.near : 0;
}

/** 찬 순간 (x, z) 의 nearKicker.radius 안에 있는 상대의 비트 (선수 id 자리) — nearLock 이 읽는다. */
function nearMask(match, team, x, z) {
  let m = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team !== team && o.state !== 'out' && hyp2(o.x - x, o.z - z) <= IC.nearKicker.radius) m |= 1 << o.id;
  }
  return m;
}

/** 땅볼 패스의 겨냥 도착 빠르기 (부록 B.2 패스 무게): 거리 arriveNearDist → arriveFarDist 에서 arriveSpeed → arriveFar. */
function groundArrive(d) {
  const G = PS.ground;
  return G.arriveSpeed + (G.arriveFar - G.arriveSpeed) * clamp((d - G.arriveNearDist) / (G.arriveFarDist - G.arriveNearDist), 0, 1);
}

/**
 * 띄워 넘기는 패스의 각 (2.10절의 2번): 공에서 sb m 앞의 상대 위를 dink.clearY 넘게 지나 d m 앞에 떨어지는 가장 낮은 각. 넘길 수 없으면 0.
 * b = 공(또는 { y } — 고르는 단계의 어림).
 */
function dinkAngle(match, b, sb, d) {
  const pitch = pitchOf(match);
  const g = pitch.gravity; const k = ballDrag(match);
  const y0 = Math.max(b.y, ballRadius(b));
  const se = Math.max(0.1, sb - PL.radius - ballRadius(b));      // 공이 그 상대의 몸(원기둥)에 닿기 시작하는 자리 — 여기서 이미 머리 위여야 한다
  for (let th = DK.angleMin; th <= DK.angleMax + 1e-9; th += DK.step) {
    const v = lobPassSpeed(match, d, th);
    const c = Math.cos(th);
    const y = y0 + se * Math.tan(th) - (g * se * se) / (2 * v * v * c * c) * (1 + 0.3 * k * se);
    if (y >= DK.clearY) return th;
  }
  return 0;
}

function passError(match, p, ux, uz, kind, oneTouch) {
  const E = PS.error;
  let sd = (10 - p.stats.pass) * E.perStat;
  if (oneTouch) sd += PS.oneTouch.errorAdd;
  if (opponentNear(match, p, E.pressureRadius)) sd += E.pressure;
  if (Math.abs(wrapAngle(yawOf(ux, uz) - p.yaw)) > Math.PI / 2) sd += E.turned;
  if (kind === 'lob') sd *= E.lobScale;
  if (oneTouch && p.act && p.act.otPerfect) sd *= PS.oneTouch.perfect.error;      // 완벽 원터치 (2.11절)
  if (p.d.own) sd *= p.d.own.passMul;
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).passError;
  return gauss(match.rng.sim) * sd * (2 - footScale(p, ux, uz));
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const rx = o.x - b.x; const rz = o.z - b.z;
    const along = rx * ux + rz * uz;
    if (along <= 0.5 || along >= d - LB.blockerEndGap) continue;
    if (Math.abs(rx * uz - rz * ux) > LB.blockerLateral) continue;
    if (along < sb) sb = along;
  }
  if (sb === Infinity) return theta;
  const y0 = Math.max(b.y, ballRadius(b));
  const g = pitch.gravity; const k = ballDrag(match);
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
  let kind = p.sub;
  const q = a.to >= 0 ? match.players[a.to] : null;
  const pitch = pitchOf(match);
  let tx; let tz; let v0; let vy = 0; let spin = null; let style = null;
  // 띄워 넘기기 (2.10절의 2번): 땅볼 줄을 가까이서 막은 상대가 있으면 그 위로 넘기는 낮은 로빙 (원터치는 그대로 땅볼)
  let dink = 0; let dinkD = 0;
  if (q && (kind === 'ground' || kind === 'firm') && !a.oneTouch) {
    const sb = dinkBlock(match, p.team, b.x, b.z, q.x, q.z);
    if (sb > 0) { dinkD = Math.max(1, hyp2(q.x - b.x, q.z - b.z)); dink = dinkAngle(match, b, sb, dinkD); }
  }
  if (!q) {
    // 빈 곳 패스 (§3.2): 짧게 = 스틱 쪽 shortDist 땅볼, 길게 = longDist 스루
    const SPc = PS.space;
    const dir = Number.isFinite(a.ax) ? { x: a.ax, z: a.az } : aimDir(p);   // 누를 때 정한 조준 (찰 때의 스틱이 아니라)
    const long = kind === 'through' || kind === 'lob' || kind === 'firm';
    const far = long ? SPc.longDist : SPc.shortDist;
    tx = clamp(b.x + dir.x * far, -L + SPc.edgeMargin, L - SPc.edgeMargin);
    tz = clamp(b.z + dir.z * far, -F.halfWidth + 1.5, F.halfWidth - 1.5);
    const d = Math.max(1, hyp2(tx - b.x, tz - b.z));
    v0 = groundPassSpeed(match, d, long ? SPc.longArrive : SPc.shortArrive, p.d.passMax);
  } else if (dink > 0) {
    v0 = lobPassSpeed(match, dinkD, dink);
    const T = (2 * v0 * Math.sin(dink)) / pitch.gravity;
    tx = clamp(q.x + q.vx * T * DK.lead, -L + 0.5, L - 0.5); tz = clamp(q.z + q.vz * T * DK.lead, -F.halfWidth + 0.5, F.halfWidth - 0.5);
    v0 = lobPassSpeed(match, Math.max(1, hyp2(tx - b.x, tz - b.z)), dink);
    vy = v0 * Math.sin(dink);
    v0 *= Math.cos(dink);
    a.ty = dink;
    kind = 'lob'; style = 'dink';
  } else if (kind === 'lob') {
    let d = hyp2(q.x - b.x, q.z - b.z);
    const spot = a.human ? lobSpot(match, p, q) : null;
    let theta;
    if (spot) { tx = spot.x; tz = spot.z; theta = spot.th; } else {
      theta = lobAngle(match, p, b, q.x, q.z, Math.max(d, 1));
      const T = (2 * lobPassSpeed(match, d, theta) * Math.sin(theta)) / pitch.gravity;
      tx = q.x + q.vx * T * PS.lob.leadFactor; tz = q.z + q.vz * T * PS.lob.leadFactor;
    }
    d = hyp2(tx - b.x, tz - b.z);
    v0 = lobPassSpeed(match, Math.max(d, 1), theta);
    vy = v0 * Math.sin(theta);
    v0 *= Math.cos(theta);
    a.ty = theta;
  } else {
    let d = hyp2(q.x - b.x, q.z - b.z);
    const arrive = kind === 'through' ? PS.through.arriveSpeed : kind === 'firm' ? PS.ground.firmArriveSpeed : groundArrive(d);
    const lead = kind === 'through' ? PS.through.leadFactor : PS.ground.leadFactor;
    v0 = groundPassSpeed(match, d, arrive, p.d.passMax);
    const T = d / Math.max(1, (v0 + arrive) / 2);
    tx = q.x + q.vx * T * lead; tz = q.z + q.vz * T * lead;
    if (kind === 'through' && a.human) {
      // 사람의 스루: 동료가 상대보다 먼저 닿을 여유가 가장 큰 앞자리 (PLAY3 부록 B.5)
      const spot = throughSpot(match, p, q);
      tx = spot.x; tz = spot.z;
    } else if (kind === 'through') {
      // 앞 공간: 받는 선수가 앞쪽으로 달리면 그 달리는 쪽으로, 아니면 상대 골문 쪽으로 (스루는 앞으로 주는 패스만 — passKind)
      const dir = dirOf(p.team);
      const sp = hyp2(q.vx, q.vz);
      if (sp > PS.through.runMinSpeed && (q.vx * dir) / sp >= PS.through.runMinDot) { tx += (q.vx / sp) * p.d.throughLead; tz += (q.vz / sp) * p.d.throughLead; }
      else tx += dir * p.d.throughLead;
    }
    tx = clamp(tx, -L + 0.5, L - 0.5); tz = clamp(tz, -F.halfWidth + 0.5, F.halfWidth - 0.5);
    d = hyp2(tx - b.x, tz - b.z);
    v0 = groundPassSpeed(match, d, arrive, p.d.passMax);
  }
  let ux = tx - b.x; let uz = tz - b.z;
  const len = hyp2(ux, uz) || 1;
  ux /= len; uz /= len;
  const oneTouch = !!a.oneTouch;
  // 원터치는 ×1.1 (GDD 6.4). 로빙은 속도를 키우면 겨냥점을 21% 넘기므로 땅볼 계열에만 곱한다.
  const perfect = oneTouch && !!a.otPerfect;
  if (oneTouch && kind !== 'lob') v0 *= perfect ? PS.oneTouch.perfect.speed : PS.oneTouch.speedScale;
  const line = kind === 'through' ? abLevel(p, 'ab_through') : 0;                             // 낚싯줄 패스 (SHOP_SPEC 4.5)
  let err = passError(match, p, ux, uz, kind, oneTouch);
  if (line > 0) { err *= atLevel(LINE.error, line); v0 *= atLevel(LINE.speed, line); }
  const ang = yawOf(ux, uz) + err;
  ux = Math.sin(ang); uz = Math.cos(ang);
  if (kind === 'lob') { const bs = style === 'dink' ? DK.backspin : PS.lob.backspin; spin = { x: -uz * bs, y: 0, z: ux * bs }; }
  const foot = footFor(p, ux, uz);
  a.foot = foot; a.tx = tx; a.tz = tz;
  ballKick(match, p, { x: ux * v0, y: vy, z: uz * v0 }, spin, { kind, foot, cls: 'kick_pass', mag: null });
  b.pass = { from: p.id, to: a.to, kind, style, tick: match.simTick, oneTouch, kickX: b.x, kickZ: b.z, kickTick: match.simTick, near: nearMask(match, p.team, b.x, b.z) };
  emit(match, 'pass', { by: p.id, to: a.to, kind, x: b.x, y: b.y, z: b.z, tx, tz, speed: hyp3(b.vx, b.vy, b.vz), oneTouch, style, perfect });
  if (line > 0) { b.pass.abTrap = atLevel(LINE.trap, line); b.pass.abLane = laneMask(match, p.team, b.x, b.z, ux, uz, hyp2(tx - b.x, tz - b.z) + 3); abPass(match, p, 'ab_through', -1); }
  match.teams[p.team].stats.passes += 1;
  p.rec.passes += 1;
  onHumanPass(match, p, q, tx, tz);
}

const LINE = abilityOf('ab_through');

/** 찬 틱에 길(방향 u, 길이 len) 옆 lane m 안에 서 있던 상대의 비트: 길 위에 선 상대는 낚싯줄 패스도 그대로 막는다 */
function laneMask(match, team, x, z, ux, uz, len) {
  let m = 0;
  for (let i = (1 - team) * 5, n = i + 5; i < n; i++) {
    const o = match.players[i];
    const rx = o.x - x; const rz = o.z - z;
    const along = rx * ux + rz * uz;
    if (along > 0 && along < len && Math.abs(rx * uz - rz * ux) <= LINE.lane) m |= 1 << i;
  }
  return m;
}

// ── 격투 행동의 시작 ───────────────────────────────────────────────────────────

const DL = CB.deliberate;

/** 자동 조준: lockOnRange · lockOnArc 안의 가장 가까운 상대 쪽으로 몸을 돌리고 그 id 를 돌려준다. 사람은 공 가진 상대가 먼저다 (PLAY3 2.3). */
function lockOn(match, p) {
  const C = CB.chain;
  let best = null; let bestD = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out') continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    const d = hyp2(dx, dz);
    if (d > C.lockOnRange || d >= bestD) continue;
    if (Math.abs(wrapAngle(yawOf(dx, dz) - p.yaw)) > C.lockOnArc) continue;
    best = o; bestD = d;
    if (p.ctrl >= 0 && o.hasBall) break;
  }
  return best ? best.id : -1;
}

/** 점 (x, z) 쪽으로 몸을 최대 limit 만큼 돌린다. */
function turnTo(p, x, z, limit) {
  p.yaw = wrapAngle(p.yaw + clamp(wrapAngle(yawOf(x - p.x, z - p.z) - p.yaw), -limit, limit));
}

/** 반격이 달려들 상대: counterReach m 안의 때릴 수 있는 가장 가까운 상대 (방향은 가리지 않는다). 없으면 null. */
function counterTarget(match, p) {
  let best = null; let bestD = CB.perfectDodge.counterReach;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out' || !isHittable(match, o)) continue;
    const d = hyp2(o.x - p.x, o.z - p.z);
    if (d < bestD) { best = o; bestD = d; }
  }
  return best;
}

function startStrike(match, p, index) {
  const kinds = ['jab', 'hook', 'roundhouse'];
  const kind = kinds[index];
  const def = strikeDef(kind);
  const counter = p.counter > 0;
  let startup = Math.max(1, def.startup - (counter ? CB.perfectDodge.counterStartupCut : 0));
  let target = lockOn(match, p);
  let lunge = def.lunge;
  const foe = counter ? counterTarget(match, p) : null;
  if (foe) {
    // 반격: 굴러 나온 자리에서 상대 앞까지 한 번에 달려든다 (구르기는 상대에게서 3 m 넘게 떨어진다)
    const PD = CB.perfectDodge;
    target = foe.id;
    turnTo(p, foe.x, foe.z, Math.PI);
    lunge = clamp(hyp2(foe.x - p.x, foe.z - p.z) - DL.lungeGap, 0.3, PD.counterLunge);
    startup = Math.max(startup, Math.ceil(lunge / PD.counterStep) - 1);
  } else if (target >= 0) {
    const q = match.players[target];
    if (p.ctrl >= 0 && q.hasBall) {
      // 사람이 공 가진 상대에게 뻗은 발 (PLAY3 2.3): 발이 닿을 때의 자리로 최대 lungeTurn 돌고, 그 앞 lungeGap m 까지 달려든다
      const t = (startup + def.active * 0.5) / 60;
      const x = q.x + q.vx * t; const z = q.z + q.vz * t;
      turnTo(p, x, z, DL.lungeTurn);
      lunge = clamp(hyp2(x - p.x, z - p.z) - DL.lungeGap, DL.lunge[0], DL.lunge[1]);
    } else turnTo(p, q.x, q.z, CB.chain.lockOnTurn);
  }
  setState(match, p, 'strike', {
    sub: kind, len: startup + def.active + def.recovery,
    act: { chain: index + 1, startup, active: def.active, recovery: def.recovery, cancelFrom: def.cancelFrom, hit: false, counter, target, hits: [], lunge, cLeft: counter ? p.counter : 0 },
  });
  if (counter) p.counter = 0;                        // 헛치면 tickStrike 가 남은 창을 돌려준다
  p.chain = (index + 1) % 3;
  p.chainExpire = startup + def.active + def.recovery + CB.chain.resetTicks;
  emit(match, 'swing', { by: p.id, kind, chain: index, counter, x: p.x, y: p.y + 1.2, z: p.z, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw) });
}

/** 상대(공 가진 상대 먼저) 가운데 (ux, uz) ±cone · range 안에서 가장 가까운 선수. 없으면 null. */
function aimTarget(match, p, ux, uz, cone, range) {
  const b = match.ball;
  const carrier = b.mode === 'owned' && b.owner >= 0 && match.players[b.owner].team !== p.team ? match.players[b.owner] : null;
  const base = yawOf(ux, uz);
  if (carrier && hyp2(carrier.x - p.x, carrier.z - p.z) <= range && Math.abs(wrapAngle(yawOf(carrier.x - p.x, carrier.z - p.z) - base)) <= cone && isHittable(match, carrier)) return carrier;
  let best = null; let bestD = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state === 'out' || !isHittable(match, o)) continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    const d = hyp2(dx, dz);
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
  const t = aimTarget(match, p, dx, dz, p.ctrl >= 0 ? DL.bargeCone : B.aim.cone, B.aim.range);
  if (t) { const d = hyp2(t.x - p.x, t.z - p.z) || 1; dx = (t.x - p.x) / d; dz = (t.z - p.z) / d; }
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
  const d0 = hyp2(b.x - p.x, b.z - p.z);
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
    const d = hyp2(dx, dz) || 1e-6;
    const su = slideStartup(S, p, dx / d, dz / d) / 60;
    const gap = d - (reachFoot + (t > su ? slideTravel(S, scale, Math.min(t - su, Ta)) : 0));
    if (gap <= 0) { bx = dx; bz = dz; bd = d; found = true; break; }
  }
  if (!found) {
    // 닿는 자리가 짧은 앞섬 안에 없다: 준비가 끝날 때의 공 자리 (멀리 앞서 가지 않는다)
    const su = S.startup / 60;
    bx = b.x + vx * su - p.x; bz = b.z + vz * su - p.z;
    bd = hyp2(bx, bz);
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

export function startDodge(match, p) {
  const D = CB.dodge;
  const a = aimDir(p);
  setState(match, p, 'dodge', { sub: 'roll', len: D.total, act: { dx: a.x, dz: a.z, iStart: D.iStart, iEnd: D.iEnd, perfect: false } });
  spendStamina(p, PL.stamina.costDodge);
  emit(match, 'dodge', { by: p.id, kind: 'roll', dx: a.x, dz: a.z, x: p.x, z: p.z });
}

export function startSpin(match, p) {
  const S = CB.spin;
  const a = aimDir(p);
  const side = Math.sin(p.yaw) * a.z - Math.cos(p.yaw) * a.x > 0 ? 'L' : 'R';
  setState(match, p, 'spin', { sub: side, len: S.total, act: { dx: a.x, dz: a.z, iStart: S.iStart, iEnd: S.iEnd, perfect: false } });
  p.cdSpin = S.cooldown;
  spendStamina(p, PL.stamina.costSpin);
  emit(match, 'dodge', { by: p.id, kind: 'spin', dx: a.x, dz: a.z, x: p.x, z: p.z });
}

// ── 새 행동 고르기 (idle · move) ───────────────────────────────────────────────

/**
 * football-2 0단계 C (FEEL F-14): 사람이 공을 가진 채 A 를 누른 틱에 passAim{by, to, kind} — 받을 동료(planPass 의 계획, 상태를 고치지 않음).
 * 누르는 동안 받는 사람 · 종류가 바뀌면 다시 낸다(PASS_AIM_GAP 틱에 한 번까지). 사건만 낸다: 실제 패스는 뗄 때 지금 규칙 그대로.
 */
function passAimWatch(match, p, pl) {
  const h = p.hold.a;
  if (p.ctrl < 0 || h < 1) return;
  if (h !== 1 && match.simTick - pl.paT < PASS_AIM_GAP) return;
  if (h === 1) pl.lkK = '';
  const plan = planPass(match, p, h);
  if (h === 1) lockReceiver(pl, 's', plan.q, plan.aim);
  const to = plan.q ? plan.q.id : -1;
  const kind = plan.cross ? 'cross' : plan.kind;
  if (h !== 1 && to === pl.paTo && kind === pl.paKind) return;
  pl.paTo = to; pl.paKind = kind; pl.paT = match.simTick;
  emit(match, 'passAim', { by: p.id, to, kind });
}

function startFromFree(match, p) {
  const buf = p.buf;
  const pl = match.core.pl[p.id];
  if (buf.ult > 0) { buf.ult = 0; specialPress(match, p, true); if (p.state !== 'idle' && p.state !== 'move') return; }
  if (buf.s > 0) { buf.s = 0; specialPress(match, p, false); if (p.state !== 'idle' && p.state !== 'move') return; }
  if (p.hasBall) {
    if (buf.c > 0 && abOf(p)) { const m = pickMove(match, p); if (m) { buf.c = 0; startMove(match, p, m); return; } }      // 도전 모드의 드리블 기술: 보통 스핀의 쿨다운과 따로 간다
    if (buf.c > 0 && p.cdSpin <= 0) { buf.c = 0; startSpin(match, p); return; }
    if (buf.b > 0 || (pl.lkB && p.cmd.b)) { buf.b = 0; pl.lkB = false; startShotCharge(match, p); return; }       // lkB: 묶인 동안 눌러 아직 쥐고 있는 B (input.holdRequest)
    passAimWatch(match, p, pl);
    if (pl.relA > 0 || pl.rqA > 0) { const h = pl.relA || pl.rqA; pl.relA = 0; pl.rqA = 0; startPass(match, p, h); return; }   // rqA: 묶인 동안 누르고 뗀 classic 의 A (N1)
    if (p.hold.a >= 30) { buf.a = 0; startPass(match, p, p.hold.a); return; }
    return;
  }
  if (armedStep(match, p)) return;
  if (buf.b > 0 || buf.a > 0) {
    // 찬 순간 차는 선수 곁에 있던 상대는 그 패스를 머리로도 건드리지 못한다 (nearLock — 띄워 넘기는 패스가 바로 앞에서 끊기지 않게)
    const meet = nearLock(match, match.ball) & (1 << p.id) ? null : aerialMeet(match, p);
    if (meet) { const shoot = buf.b > 0; buf.a = 0; buf.b = 0; disarm(pl); startAerial(match, p, meet, shoot); return; }
    // 날아오는 동료 크로스: 미리 누른 A · B 는 "준비" (GAMEPLAY_SPEC §3.6)
    if (mateCross(match, p) && armable(match, p)) {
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
  // 헛친 슬라이딩 뒤 whiffLockTicks 동안은 다시 미끄러지지 못한다 (FOOTBALL2 2.9) — 그 누름은 버린다
  if (buf.b > 0) { buf.b = 0; if (pl.slideLock > 0) return; startSlide(match, p); return; }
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
  if (match.core.ab && abChasing(match, p)) return true;
  if (b.y > TR.footMaxY) return false;
  const rx = b.x - p.x; const rz = b.z - p.z;
  const v2 = b.vx * b.vx + b.vz * b.vz;
  if (v2 < 1) return false;
  const tMax = PS.oneTouch.bufferTicks / 60;
  const t = clamp(-(rx * b.vx + rz * b.vz) / v2, 0, tMax);
  return hyp2(rx + b.vx * t, rz + b.vz * t) <= TR.radius;
}

const RV = TR.rv;
const RV_COS = Math.cos(RV.sameDeg);
const MEET = { x: 0, z: 0 };

/**
 * 굴러오는 공을 가장 먼저 만날 자리를 MEET 에 (PLAY3 2.1): 공이 RV.decel 로 느려진다고 보고 2틱 간격으로 180틱까지. 그 안에 닿는 자리가 없으면
 * 공이 갈 길에서 지금 가장 가까운 점.
 */
function meetPoint(match, p) {
  const b = match.ball;
  const v = hyp2(b.vx, b.vz);
  const ux = b.vx / v; const uz = b.vz / v;
  const tStop = v / RV.decel;
  for (let k = 0; k <= 180; k += 2) {
    const t = Math.min(tStop, k / 60);
    const s = v * t - 0.5 * RV.decel * t * t;
    const x = b.x + ux * s; const z = b.z + uz * s;
    if (Math.max(0, hyp2(p.x - x, p.z - z) - RV.slack) / p.d.runSpeed + RV.react <= k / 60) { MEET.x = x; MEET.z = z; return; }
  }
  const s = Math.max(0, (p.x - b.x) * ux + (p.z - b.z) * uz);
  MEET.x = b.x + ux * s; MEET.z = b.z + uz * s;
}

/**
 * 받기 도움 (PLAY3 2.1 · 부록 B.1): 사람이 조종하는 선수에게 오는 패스를, 사람이 새 방향을 누르기 전까지 스스로 만나러 간다. drive() 앞에서 불러
 * p.cmd 의 스틱을 가상 스틱으로 바꾼다(true 를 돌려주면 부른 쪽이 drive 뒤에 되돌린다) — 가속 · 회전 · 발걸음이 평소와 같다.
 *   기억한 방향(조종을 받은 틱에 누르고 있던 스틱) ±sameDeg 는 "아직 놓지 않은 방향" — 도움이 전부 이끈다.
 *   벗어난 방향을 newTicks 틱 누르면: 만날 자리 쪽이면 그대로 돕고, 아니면 스틱을 sideMix 만큼 섞고, 등진 채 outTicks 틱이면 도움을 끈다.
 * match.cfg.options.recvAssist: 'full' 위 규칙 · 'soft' 새 방향을 newTicks 틱 누르면 바로 끔 · 'off' 도움 없음.
 * 단추(원터치 · 슛 · 회피)는 언제나 startFromFree 가 먼저 듣는다. 크로스는 공중 만남 자리(airMeet)로 달려간다 (2.5).
 */
function receiveSteer(match, p) {
  const opt = match.cfg.options.recvAssist;
  const b = match.ball;
  const pass = b.pass;
  if (opt === 'off' || p.ctrl < 0 || b.mode !== 'free' || !pass || pass.to !== p.id || pass.from < 0 || match.players[pass.from].team !== p.team) return false;
  const pl = match.core.pl[p.id];
  const s = stickOf(p);
  if (pl.assistTick !== pass.tick || pl.rvC !== p.ctrl) {
    pl.assistTick = pass.tick; pl.rvC = p.ctrl; pl.assist = 0; pl.assistOff = false;
    pl.rvX = s.m > 0 ? s.x / s.m : 0; pl.rvZ = s.m > 0 ? s.z / s.m : 0; pl.rvNew = 0; pl.rvRel = 0;
  }
  if (pl.assistOff) return false;
  if (b.vx * b.vx + b.vz * b.vz < 0.25) return false;
  const air = !b.grounded && b.y > TR.footMaxY;
  const head = pass.kind === 'cross' && !b.grounded ? airMeet(match, p) : null;
  if (head) { MEET.x = head.x; MEET.z = head.z; }
  else if (air && ballLanding(match, SIM)) { MEET.x = SIM.x; MEET.z = SIM.z; } else meetPoint(match, p);
  const dx = MEET.x - p.x; const dz = MEET.z - p.z;
  const d = hyp2(dx, dz);
  let w = 0;
  if (s.m >= IN.aimNeutral) {
    pl.rvRel = 0;
    pl.rvNew = (s.x * pl.rvX + s.z * pl.rvZ) / s.m >= RV_COS ? 0 : pl.rvNew + p.ts;
    if (pl.rvNew >= RV.newTicks) {
      if (opt === 'soft') { pl.assistOff = true; return false; }
      const c = d > 0.05 ? (s.x * dx + s.z * dz) / (s.m * d) : 1;
      if (c < RV.outDot && pl.rvNew >= RV.outTicks) { pl.assistOff = true; return false; }
      w = c >= 0 ? 0 : RV.sideMix;
    }
  } else {
    pl.rvNew = 0; pl.rvRel += p.ts;
    if (pl.rvRel >= RV.relTicks) { pl.rvX = 0; pl.rvZ = 0; }
  }
  if (pl.assist >= RV.maxStep) return false;
  const k = d > 1e-3 ? Math.min(1, (d * MT.gain) / p.d.runSpeed) / d : 0;
  p.cmd.mx = dx * k * (1 - w) + s.x * w; p.cmd.mz = dz * k * (1 - w) + s.z * w;
  if (air && d > (head ? CR.human.meet.sprintFrom : PS.lob.human.sprintFrom)) p.cmd.sprint = true;
  pl.assist += (p.speed * p.ts) / 60;
  pl.rvT = match.simTick; pl.rvTX = MEET.x; pl.rvTZ = MEET.z;          // hint.rv 가 읽는다
  return true;
}

/**
 * 사람이 조종하지 않는 선수(컴퓨터 · AI 동료)의 마중 (GDD 6.3, FOOTBALL2 부록 B.2): 내게 오는 패스면 공 길 위의 만나는 자리(띄운 공은 떨어지는 자리)로 제 발로 간다 —
 * 자리를 끌어 옮기지 않고 목표 속도를 준다(다리가 움직인다).
 *   스틱을 밀지 않은 선수: 찬 뒤 meet.ticks 틱 안, 가장 멀리 meet.maxStep m, 달리기 × meet.speedScale.
 *   스틱을 민 선수: 그 움직임에 공 길 쪽 옆걸음을 보탠다 (assistTicks 틱 · assistMaxStep m 까지). 스틱을 길과 반대로 밀면 그 패스 동안은 풀린다.
 */
function receiverAssist(match, p) {
  const b = match.ball;
  const pass = b.pass;
  if (p.ctrl >= 0) return;
  match.core.pl[p.id].rvC = -1;
  if (b.mode !== 'free' || !pass || pass.to !== p.id || pass.from < 0 || match.players[pass.from].team !== p.team) return;
  if (pass.kind === 'cross') return;   // 크로스는 준비(armSteer)가 다가간다
  const pl = match.core.pl[p.id];
  if (pl.assistTick !== pass.tick) { pl.assistTick = pass.tick; pl.assist = 0; pl.assistOff = false; }
  if (pl.assistOff) return;
  const sp2 = b.vx * b.vx + b.vz * b.vz;
  if (sp2 < 0.25) return;
  let mx; let mz;
  if (!b.grounded && b.y > TR.footMaxY && ballLanding(match, SIM)) { mx = SIM.x; mz = SIM.z; } else {
    const rx = p.x - b.x; const rz = p.z - b.z;
    const t = Math.max(0, (rx * b.vx + rz * b.vz) / sp2);
    mx = b.x + b.vx * t; mz = b.z + b.vz * t;
  }
  const dx = mx - p.x; const dz = mz - p.z;
  const d = hyp2(dx, dz);
  if (d < MT.near) return;
  const ux = dx / d; const uz = dz / d;
  const s = stickOf(p);
  const age = match.simTick - pass.tick;
  if (s.m > 0) {
    if (pl.assist >= TR.assistMaxStep - 1e-6 || age > TR.assistTicks) return;
    if ((s.x * ux + s.z * uz) / s.m < -0.5) { pl.assistOff = true; return; }
    const v = Math.min((TR.assistMaxStep / TR.assistTicks) * 60, d * MT.gain);
    pl.tvx += ux * v; pl.tvz += uz * v;
    pl.assist += (v * p.ts) / 60;
    return;
  }
  if (pl.assist >= MT.maxStep - 1e-6 || age > MT.ticks) return;
  const v = Math.min(p.d.runSpeed * MT.speedScale, d * MT.gain);
  pl.tvx = ux * v; pl.tvz = uz * v;
  pl.tyaw = yawOf(b.x - p.x, b.z - p.z); pl.turn = PL.turn.run;       // 공을 보며 다가간다
  pl.assist += (v * p.ts) / 60;
  if (p.state === 'idle') setState(match, p, 'move');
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

function tickStrike(match, p, prev) {
  const a = p.act;
  const def = strikeDef(p.sub);
  const lungeT = a.startup + a.active;
  if (p.stateTick <= lungeT) setVel(p, Math.sin(p.yaw), Math.cos(p.yaw), ((Number.isFinite(a.lunge) ? a.lunge : def.lunge) / lungeT) * 60 * (a.hit && !a.loose ? CB.strike.hitBrake : 1));
  else { p.vx *= 0.6; p.vz *= 0.6; }
  if (!a.hit && crossed(prev, p.stateTick, lungeT)) {
    emit(match, 'whiff', { by: p.id, kind: p.sub, x: p.x + Math.sin(p.yaw) * def.range, y: p.y + 1.2, z: p.z + Math.cos(p.yaw) * def.range });
    // 헛친 타격은 회복이 whiffExtra 틱 길다 (FOOTBALL2 2.9). 연타의 이음 창은 그대로.
    p.stateLen += CB.strike.whiffExtra; if (p.chainExpire > 0) p.chainExpire += CB.strike.whiffExtra;
    if (a.cLeft > p.stateTick) p.counter = Math.max(p.counter, a.cLeft - p.stateTick);     // 헛친 반격은 창을 쓰지 않는다
  }
  if (a.wonAt >= 0 && p.hasBall && p.stateTick >= a.wonAt + DL.winFree) { toFree(match, p); return; }     // 공을 따냈다: 바로 몰고 나간다
  if (a.hit && p.buf.s > 0 && BALANCE.special.hitCancel) { p.buf.s = 0; specialPress(match, p, false); if (p.state !== 'strike') return; }
  // 공을 따냈으면 다음 누름은 연타가 아니라 패스 · 슛이다
  if (p.buf.a > 0 && !p.hasBall && a.chain < 3 && p.stateTick >= a.cancelFrom) { p.buf.a = 0; startStrike(match, p, a.chain); return; }
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

/** 헛친 태클 · 어깨치기를 버텨 낸 공 가진 상대에게 보호 (FOOTBALL2 2.9): 공 가진 상대가 survivedRadius 안에 있었으면 survivedTicks. */
function survived(match, p) {
  const b = match.ball;
  if (b.mode !== 'owned' || b.owner < 0) return;
  const c = match.players[b.owner];
  if (c.team !== p.team && hyp2(c.x - p.x, c.z - p.z) <= PRT.survivedRadius) c.protect = Math.max(c.protect, PRT.survivedTicks);
}

function tickBarge(match, p, prev) {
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
    setVel(p, a.dx, a.dz, Math.max(a.s0, (dash / a.active) * 60) * (a.hit && !a.loose ? B.hitBrake : 1));
  } else { p.vx *= 0.8; p.vz *= 0.8; }
  if (!a.hit && crossed(prev, p.stateTick, a.startup + a.active)) {
    // 헛친 어깨치기 (FOOTBALL2 2.9): 회복 whiffRecovery 틱, 일어선 뒤 whiffSlow.ticks 틱 동안 빠르기 × whiffSlow.scale
    const pl = match.core.pl[p.id];
    p.stateLen += Math.max(0, B.whiffRecovery - a.recovery);
    pl.slow2T = Math.max(pl.slow2T, p.stateLen - p.stateTick + B.whiffSlow.ticks); pl.slow2 = B.whiffSlow.scale;
    survived(match, p);
  }
  if (a.wonAt >= 0 && p.hasBall && p.stateTick >= a.wonAt + DL.winFree) { toFree(match, p); return; }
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
  const scale = slideScale(match) * (Number.isFinite(a.lunge) ? a.lunge : 1) * (a.body && a.got === 'clean' ? S.bodyBrake : 1);     // 공이 흐르기만 했으면 멈추지 않고 공을 따라간다
  if (a.got === 'clean' && !a.cut) {
    // 공을 따냈다: 짧게 더 미끄러지고 먼저 일어난다
    a.cut = true; a.wonAt = prev;
    a.active = Math.min(a.active, Math.max(1, Math.ceil(prev - a.startup) + S.win.active));
    p.stateLen = a.startup + a.active + S.win.recovery;
    if (abLevel(p, 'ab_clean') > 0) p.stateLen -= abilityOf('ab_clean').up;                      // 깨끗한 태클: 먼저 일어난다
  }
  if (p.stateTick <= a.startup) {
    // 준비: 몸과 속도를 미끄럼 방향으로 고르게 돌린다 (달려온 속도가 방향을 바꾸며 이어진다)
    const f = Math.min(1, p.stateTick / Math.max(1, a.startup));
    if (Number.isFinite(a.turn)) p.yaw = wrapAngle(a.yaw0 + a.turn * f);
    if (Number.isFinite(a.vx0)) {
      const s0 = hyp2(a.vx0, a.vz0);
      const sF = s0;   // 서 있던 선수는 준비 동안 제자리 (헛친 태클 거리 = 활성 구간의 미끄럼 — GDD 18.1 표)
      p.vx = a.vx0 * (1 - f) + a.dx * sF * f; p.vz = a.vz0 * (1 - f) + a.dz * sF * f;
    }
  } else if (p.stateTick <= a.startup + a.active) {
    if (Number.isFinite(a.turn)) p.yaw = wrapAngle(a.yaw0 + a.turn);
    const u = (p.stateTick - a.startup) / a.active;
    setVel(p, a.dx, a.dz, (S.speedStart + (S.speedEnd - S.speedStart) * u) * scale);
  } else { p.vx *= 0.5; p.vz *= 0.5; }   // 회복: 누운 채 곧 멈춘다 (태클 거리는 활성 구간의 미끄럼 — GDD 18.1)
  if (crossed(prev, p.stateTick, a.startup + a.active) && a.got === 'none') {
    emit(match, 'tackle', { by: p.id, result: 'whiff', victim: -1, x: p.x, z: p.z, how: 'slide', deliberate: p.ctrl >= 0 });
    const O = p.d.own;
    p.stateLen += (O ? O.down : S.whiffRecovery) - S.recovery;
    const cl = abLevel(p, 'ab_clean'), lock = cl > 0 ? atLevel(abilityOf('ab_clean').whiff, cl) : S.whiffLockTicks;
    match.core.pl[p.id].slideLock = p.stateLen - p.stateTick + (O ? Math.round((lock * O.lock) / S.whiffLockTicks) : lock);     // 일어선 뒤 whiffLockTicks 동안 다시 슬라이딩 불가 (2.9절). 내 몸의 몫은 기술의 값에 곱한다
    survived(match, p);
  }
  a.phase = slidePhase(a, p, S);
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

function tickDodge(match, p) {
  const a = p.act;
  if (a.ab) return tickMove(match, p);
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
    else { p.yaw = Math.atan2(a.dx, a.dz); if (p.hasBall) { match.ball.exposed = Math.max(match.ball.exposed, DR.exposed.spinRecoveryTicks); p.protect = 0; } }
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
  // 받기 보호 · 싸움에서 진 쪽의 비용 (FOOTBALL2 2.3 · 2.9)
  // p.protect 는 정수 틱(상태 칸)이다 — 느린 시간(ts < 1)의 자투리는 pl.protF 에 모았다가 1 이 되면 한 틱 줄인다
  if (p.protect > 0) {
    if (!p.hasBall) { p.protect = 0; pl.protF = 0; }
    else { pl.protF = (pl.protF || 0) + ts; if (pl.protF >= 1) { const n = Math.floor(pl.protF); pl.protF -= n; p.protect = Math.max(0, p.protect - n); } }
  } else if (pl.protF) pl.protF = 0;
  if (pl.beatenT > 0) pl.beatenT = Math.max(0, pl.beatenT - ts);
  if (pl.slideLock > 0) pl.slideLock = Math.max(0, pl.slideLock - ts);
  if (pl.slow2T > 0) pl.slow2T = Math.max(0, pl.slow2T - ts);
  if (pl.abCd > 0) pl.abCd = Math.max(0, pl.abCd - ts);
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
    if (FREE[p.state]) {
      const mx = p.cmd.mx; const mz = p.cmd.mz; const sprint = p.cmd.sprint;
      const steer = !p.scripted && receiveSteer(match, p);
      if (match.core.ab) chaseRun(match, p);
      drive(match, p, 1, 1);
      p.cmd.sprint = sprint;
      if (steer) {
        p.cmd.mx = mx; p.cmd.mz = mz;
        if (pl.tvx === 0 && pl.tvz === 0) { pl.tyaw = yawOf(match.ball.x - p.x, match.ball.z - p.z); pl.turn = PL.turn.run; }      // 자리에 서서 기다리면 공을 본다
      }
      if (pl.slow2T > 0) { pl.tvx *= pl.slow2; pl.tvz *= pl.slow2; }                 // 다툼에 짐 · 헛친 어깨치기 (2.9절)
      if (p.protect > 0 && p.cutback === PL.turn.cutbackTicks) p.protect = 0;         // 이 틱에 급정지 턴(스스로 노출): 보호 끝
      if (!p.scripted) { receiverAssist(match, p); armSteer(match, p); }
    }
  }
  if (pl.aerArm && !FREE[p.state]) disarm(pl);
  const prev = p.stateTick;
  advance(p);
  switch (p.state) {
    case 'charge': tickCharge(match, p, prev); break;
    case 'kick': tickKick(match, p, prev); break;
    case 'aerial': tickAerial(match, p, prev); break;
    case 'strike': tickStrike(match, p, prev); break;
    case 'barge': tickBarge(match, p, prev); break;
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
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_]; stepPlayer(match, p); }
  modsOf(match).specials.commitSpecialRequests(match);
}

// ── 10단계의 훅: 받기 · 가로채기 · 몸 ───────────────────────────────────────────

function canTrap(match, p) {
  return (p.state === 'idle' || p.state === 'move') && p.reacq <= 0 && p.ts > 0 && p.grounded && !p.scripted;
}

/**
 * 등지고 받기 (POLISH_SPEC 2.8): 서 있는 상대 필드 선수가 hold.near m 안에서 등 뒤(몸이 보는 쪽의 반대 반원)에 붙어 있는가. 앞을 막아선 상대가 있으면 등진 것이 아니다.
 * 동료의 패스를 받을 때만 묻는다: 흐른 공을 줍거나 가로챈 것까지 세면 한 경기에 17번이라 바라는 2–6번이 되지 않고, 거리를 1 m 로 줄여도 9번이다 (사람 대신 24판). 이 식으로 약 4번이다.
 */
function heldOff(match, p) {
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  let back = false;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.isGK || !standing(o)) continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    if (hyp2(dx, dz) > HO.near) continue;
    if (dx * fx + dz * fz >= 0) return false;
    back = true;
  }
  return back;
}

/**
 * 공을 발밑에 들인다 (받기 · 가로채기). 원터치면 trap 사건 · 노출 없이 1틱 뒤에 찬다 (GDD 6.3).
 * 동료의 패스였으면 passDone — oneTouch 는 그 패스가 원터치로 찬 것이었는가(pass 사건의 같은 칸).
 */
function trapBall(match, p, b, touch) {
  const speed = hyp3(b.vx, b.vy, b.vz);
  const rel = hyp3(b.vx - p.vx, b.vy, b.vz - p.vz);          // 받는 순간 선수에 대한 공의 빠르기 (capture 와 같은 식)
  const inX = b.vx - p.vx; const inZ = b.vz - p.vz;                 // 공이 선수에게 들어오던 방향 (수평)
  const kind = b.y <= TR.footMaxY ? 'foot' : 'chest';
  const pass = b.pass;
  const shot = b.shot;
  const fromMate = pass && pass.from >= 0 && pass.from !== p.id && match.players[pass.from].team === p.team;
  const fromOpp = (pass && pass.from >= 0 && match.players[pass.from].team !== p.team) || (shot && shot.team !== p.team);
  const at = { x: b.x, y: b.y, z: b.z };
  const target = !!pass && pass.to === p.id;
  const prevAssist = match.core.assist; // 원투 감지(사건만): 받기 전의 '마지막으로 받은 패스'
  if (fromOpp) ballGive(match, p, 'intercept', pass ? 'intercept' : null);
  else ballGive(match, p, fromMate ? 'trap' : 'loose');
  if (!touch) {
    // 조절된 첫 터치 (FOOTBALL2 3.6): 공을 발밑으로 끌어오지 않고 그 자리에서 힘을 죽여 내보낸다. 방향은 스틱(stickMin 이상 — 가려는 쪽으로
    // 치고 나간다), 스틱이 없으면 공이 오던 방향 그대로(발에 맞고 힘이 죽어 발밑으로 굴러온다). 명세는 '몸 방향' 이지만 받는 선수는 공을 보고
    // 서므로 그러면 공이 찬 사람 쪽으로 되튀어 나간다 → 오던 방향으로 바꿨다. 오던 속도가 거의 없으면 몸 방향.
    // 노출은 무거운 터치(받을 수 있는 가장 빠른 공의 heavyRel 배를 넘음)에만 — 보통 받기는 뺏기지 않는다.
    // 방향 퍼스트터치 (FOOTBALL2 2.11): 스틱 ≥ firstTouch.stickMin 이면 공을 그 방향 firstTouch.dist m 로 받는다.
    // 받기 보호 (2.3절): 깨끗한 받기(속도 차 ≤ cleanRel · trapMax)면 내게 온 패스는 protect.ticks, 그 밖(가로챔 · 흐른 공)은 interceptTicks.
    const st = stickOf(p);
    const inM = hyp2(inX, inZ);
    let dx = Math.sin(p.yaw); let dz = Math.cos(p.yaw);
    const steer = st.m >= FT.stickMin;
    if (steer) { dx = st.x / st.m; dz = st.z / st.m; } else if (inM > TR.cushion.min) { dx = inX / inM; dz = inZ / inM; }
    const heavy = rel > TR.cushion.heavyRel * p.d.trapMax;
    ballCushion(match, p, rel, dx, dz, heavy, inX, inZ, steer ? FT.dist : 0);
    // 사람이 조종하는 선수는 humanTicks 동안 (PLAY3 2.3)
    p.protect = !heavy && rel <= PRT.cleanRel * p.d.trapMax ? (target ? (p.ctrl >= 0 ? PRT.humanTicks : PRT.ticks) : PRT.interceptTicks) : 0;
    const press = p.ctrl >= 0 && fromMate && !heavy && st.m > HO.stick && heldOff(match, p);
    emit(match, 'trap', { by: p.id, kind, x: at.x, y: at.y, z: at.z, speed, cls: 'trap', ...(press ? { press: true } : null) });
    applyFeel(match, 'trap', { attacker: p.id, ball: true });
  }
  if (fromMate) {
    const passer = match.players[pass.from];
    const long = pass.kind === 'lob' || pass.kind === 'cross' || hyp2(passer.x - p.x, passer.z - p.z) >= 20;
    const ot = !!pass.oneTouch;
    emit(match, 'passDone', { by: passer.id, to: p.id, kind: pass.kind, long, oneTouch: ot, x: at.x, y: at.y, z: at.z });
    match.teams[p.team].stats.passesDone += 1;
    addKi(match, passer, long ? KI.longPassDone : KI.passDone, 'passDone');
    if (ot) addKi(match, passer, KI.oneTouch, 'oneTouch');
    addKi(match, p, KI.passReceive, 'passReceive');
    // football-2 0단계 C: 원투 = 내가 준 패스를 받은 동료가 2초(ONE_TWO_TICKS) 안에 다시 내게 준 공을 받음. 사건만 내고 규칙은 그대로
    if (prevAssist.from === p.id && prevAssist.team === p.team && pass.from === passer.id && match.core.playTick - prevAssist.at <= ONE_TWO_TICKS) {
      emit(match, 'oneTwo', { a: p.id, b: passer.id, x: at.x, z: at.z });
    }
    match.core.assist = { from: passer.id, team: p.team, at: match.core.playTick };
  }
  if (touch) startOneTouch(match, p, touch);
}

/** 원터치 (GDD 6.3 · 6.4): 받은 틱에 kick 으로 들어가 다음 틱에 찬다. A = 패스(×1.1, 오차 +2°), B = 슛. */
function startOneTouch(match, p, touch) {
  const pl = match.core.pl[p.id];
  // 완벽 원터치 (FOOTBALL2 2.11): 공이 닿기 perfect.window 틱 안에 누른 A — 빠르기 × perfect.speed, 오차 × perfect.error
  const perfect = touch === 'a' && PS.oneTouch.bufferTicks - (pl.otA || 0) <= PS.oneTouch.perfect.window;
  pl.otA = 0; pl.otB = 0; p.buf.a = 0; p.buf.b = 0;
  if (touch === 'b') { startShotKick(match, p, ONE_TOUCH_SHOT_HOLD, false, true); return; }
  const plan = planPass(match, p, p.hold.a);
  const act = passAct(p, plan, 1, true);
  act.otPerfect = perfect;
  setState(match, p, 'kick', { sub: plan.kind, len: 1 + PS.recoveryTicks, act });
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
  // 가로채기 (FOOTBALL2 2.6): 날아가는 패스 · 슛을 대상이 아닌 선수가 받는 반경은 공이 빠를수록 작고(radiusSlow → radiusFast), 받을 수 있는
  // 속도 차는 trapMax × trapScale. fastFrom 이상의 공은 fastFootMaxY 아래(발)에서만. 찬 순간 차는 선수 곁(nearKicker.radius)에 있던 상대는
  // 공이 그 곁을 벗어날 때까지 못 받는다(nearLock). 패스 대상은 지금처럼 radiusTarget · trapMax. 흐른 공은 trap.radius.
  const pass = b.pass;
  const live = !!(pass || b.shot);
  const v = hyp3(b.vx, b.vy, b.vz);
  const rFree = live ? IC.radiusSlow + (IC.radiusFast - IC.radiusSlow) * clamp((v - IC.speedSlow) / (IC.speedFast - IC.speedSlow), 0, 1) : TR.radius;
  const tooHigh = live && v >= IC.fastFrom && b.y > IC.fastFootMaxY;
  const lock = nearLock(match, b);
  const ab = match.core.ab === true;
  const foe = ab && pass && pass.from >= 0 ? match.players[pass.from].team : -1;
  const runner = ab ? chaserOf(match) : -1;
  let best = null; let bestD = Infinity; let ties = 0;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    if (!canTrap(match, p)) continue;
    if (runner >= 0 && runner !== p.id && (runner < 5) === (p.id < 5)) continue;
    const target = !!pass && pass.to === p.id;
    if (!target && (tooHigh || (lock & (1 << p.id)))) continue;
    const d = hyp2(b.x - p.x, b.z - p.z);
    const cut = ab && foe >= 0 && foe !== p.team ? abLevel(p, 'ab_cut') : 0;             // 길목 가로채기 (SHOP_SPEC 4.5): 상대가 찬 패스를 더 멀리서, 더 빠른 공까지
    if (d > (target ? TR.radiusTarget : cut > 0 ? rFree + atLevel(CUT.reach, cut) : rFree)) continue;
    const rel = hyp3(b.vx - p.vx, b.vy, b.vz - p.vz);
    if (rel > p.d.trapMax * (target || !live ? 1 : ab ? trapScaleOf(pass, p, cut) : IC.trapScale)) continue;
    if (d < bestD - 1e-6) { best = p; bestD = d; ties = 1; }
    else if (Math.abs(d - bestD) <= 1e-6) { ties += 1; if (rand(match.rng.sim) * ties < 1) best = p; }
  }
  if (!best) return false;
  const caught = foe >= 0 && foe !== best.team && abLevel(best, 'ab_cut') > 0 ? pass.from : -1;
  trapBall(match, best, b, oneTouchOf(match, best, b));
  if (caught >= 0) { best.protect = Math.max(best.protect, CUT.guard); abOnce(match, best, 'ab_cut', caught, true); }
  return true;
}

const CUT = abilityOf('ab_cut');

/** 기술이 있는 경기에서 날아가는 공을 옆에서 잡는 힘: 낚싯줄 패스는 길 위에 서 있지 않던 상대가 덜 잡고, 길목 가로채기는 더 잡는다 */
function trapScaleOf(pass, p, cut) {
  let k = IC.trapScale;
  if (pass && pass.abTrap > 0 && !(pass.abLane & (1 << p.id)) && (pass.from < 5) !== (p.id < 5)) k *= pass.abTrap;
  return cut > 0 ? k * atLevel(CUT.fast, cut) : k;
}

const TH = BALANCE.shot.through;

/**
 * 뚫는 슛 (N2): 퍼펙트 게이지 슛이 필드 선수의 몸에 맞았다 — 그 선수는 휘청이고 공은 빠르기 × through.keep 으로 그대로 날아간다. 했으면(또는 이미 뚫은 몸이면) true.
 * 사건 shotThrough{by, body, x, y, z, speed} — ballBody 는 내지 않고 b.shot 은 살아 있다. shot.thru = 뚫은 몸의 비트. 골키퍼 · 필살기 중(수비 필살기는 막는다) · 무적인 몸은 아니다.
 */
function shotThrough(match, b, p) {
  const s = b.shot;
  if (!s || s.band !== 'perfect' || s.posted || p.isGK) return false;
  const done = s.thru || 0;
  if (done & (1 << p.id)) return true;
  if ((s.thruN || 0) >= (s.thruMax || TH.max) || p.state === 'special' || !isHittable(match, p)) return false;
  s.thru = done | (1 << p.id); s.thruN = (s.thruN || 0) + 1;
  const v = hyp2(b.vx, b.vz) || 1; const ux = b.vx / v; const uz = b.vz / v;
  // 몸 한가운데에서 비켜 맞은 만큼 그쪽으로 조금 꺾인다 (끝에 스치면 TH.deflect rad)
  const off = clamp(((b.x - p.x) * uz - (b.z - p.z) * ux) / (PL.radius + ballRadius(b)), -1, 1) * TH.deflect;
  const keep = s.thruKeep || TH.keep;                       // 무쇠 발등은 더 많이 뚫고 덜 느려진다 (ability.shotMods)
  const ca = Math.cos(off) * keep; const sa = Math.sin(off) * keep; const vx = b.vx;
  b.vx = vx * ca + b.vz * sa; b.vy *= keep; b.vz = b.vz * ca - vx * sa;
  s.speed *= keep;
  if (p.state !== 'launched') {
    p.poise = Math.max(0, p.poise - BALANCE.ball.body.blockPoise);
    p.poiseDelay = CB.poise.regenDelayTicks;
    if (p.grounded && TH.launch) launch(match, p, { vx: ux * TH.launch.speed, vy: TH.launch.up * pitchOf(match).jumpScale, vz: uz * TH.launch.speed, by: s.by, sub: 'blown', cause: 'launcher', ticks: TH.launch.ticks });
    else stagger(match, p, { ticks: TH.hitstun, kx: ux * TH.push, kz: uz * TH.push, by: s.by, sub: 'light', from: 'front' });
  }
  emit(match, 'shotThrough', { by: s.by, body: p.id, x: b.x, y: b.y, z: b.z, speed: hyp3(b.vx, b.vy, b.vz), cls: 'body_block' });
  applyFeel(match, 'body_block', { victim: p.id, ball: true });
  return true;
}

function bodies(match) {
  const b = match.ball;
  if (b.mode !== 'free') return;
  const speed = hyp3(b.vx, b.vy, b.vz);
  if (speed < 2) return;
  const r = ballRadius(b);
  const Bd = BALANCE.ball.body;
  const lock = nearLock(match, b);
  const runner = match.core.ab === true ? chaserOf(match) : -1;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const p = l_[i_];
    const s = p.state;
    if (runner >= 0 && runner !== p.id && (runner < 5) === (p.id < 5)) continue;             // 치고 달리는 동료의 공은 몸을 비켜 흘려보낸다
    if (s === 'out' || s === 'down' || s === 'getup' || s === 'launched') continue;
    // 머리 · 발을 대러 뛰어오른 선수의 몸은 접촉 틱 전까지 그 공을 막지 않는다 (PLAY3 2.5) — 제 몸에 먼저 맞아 헤딩이 사라지지 않게
    if (s === 'aerial' && p.act && !p.act.done) continue;
    if (lock & (1 << p.id)) continue;
    if (p.id === b.lastTouch && p.reacq > 0) continue;
    if (b.y > p.y + PL.height + r || b.y < p.y - r) continue;
    const dx = b.x - p.x; const dz = b.z - p.z;
    const d = hyp2(dx, dz);
    const R = PL.radius + r;
    if (d >= R) continue;
    const nx = d > 1e-6 ? dx / d : -Math.sign(b.vx || 1); const nz = d > 1e-6 ? dz / d : 0;
    const vn = b.vx * nx + b.vz * nz;
    if (vn >= 0) continue;
    if (shotThrough(match, b, p)) return;
    b.vx -= (1 + Bd.restitution) * vn * nx; b.vz -= (1 + Bd.restitution) * vn * nz;
    const keep = 0.8 / massScale(match);         // 무거운 공은 몸에 맞고 덜 튄다 (FOOTBALL2 6.2 — 기본 공은 그대로 0.8)
    b.vx *= keep; b.vz *= keep;
    b.x = p.x + nx * (R + 0.01); b.z = p.z + nz * (R + 0.01);
    const block = !!(b.shot && b.shot.team !== p.team);
    // 골키퍼의 몸에 맞은 슛은 keeper.gkBlock 이 save{cls:'gk_block'} 과 그 시간을 건다 — 여기서는 시간(applyFeel)을 걸지 않는다 (두 번 멈추지 않게).
    // 사건의 cls 는 모양 검사(schema 9.9절: block 이면 'body_block')대로 둔다 — 골키퍼일 때 빼는 것은 schema 주인에게 요청해 두었다
    emit(match, 'ballBody', { victim: p.id, by: b.lastTouch, x: b.x, y: b.y, z: b.z, speed, block, cls: block ? 'body_block' : null });
    if (block) {
      if (!p.isGK) {
        applyFeel(match, 'body_block', { victim: p.id, ball: true });
        // 골문으로 가던 슛을 몸으로 막았다: 두 사람만의 멈춤 앞에 모두가 선다 (POLISH_SPEC 2.5). 두 사람만의 멈춤은 그대로 둔다
        const T = b.shot.onTarget && match.phase === 'play' ? dramaOf(match, 'thud') : null;
        if (T) requestHitStop(match, T.blockOnTarget, 'global');
        // 막힌 공은 힘이 죽고 떠오른다: 누구의 것도 아닌 공으로 읽힌다
        if (speed >= Bd.blockStaggerSpeed) { b.vx *= Bd.blockKeep; b.vz *= Bd.blockKeep; b.vy = Math.max(b.vy, Bd.blockPop * pitchOf(match).jumpScale); b.grounded = false; b.rolling = false; }
      }
      addKi(match, p, KI.shotBlock, 'shotBlock');
      b.shot = null;
    }
    if (speed >= Bd.blockStaggerSpeed && isHittable(match, p) && p.state !== 'special' && !p.isGK) {
      p.poise = Math.max(0, p.poise - Bd.blockPoise);
      p.poiseDelay = CB.poise.regenDelayTicks;
      stagger(match, p, { ticks: Bd.blockHitstun, kx: -nx * Bd.blockPush, kz: -nz * Bd.blockPush, by: b.lastTouch, sub: speed >= Bd.blockHeavySpeed ? 'heavy' : 'light', from: 'front' });
    }
    b.lastTouch = p.id; b.lastTouchTeam = p.team; b.lastTouchTick = match.simTick; b.noTouch = 0;
    b.pass = null;
    return;
  }
}

export const BALL_HOOKS = Object.freeze({ capture, bodies });

