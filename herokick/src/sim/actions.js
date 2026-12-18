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
import { ballGive, ballKick, ballRadius, predictBall, predictPath } from './physics.js';
import { surfaceAt, pitchOf, pitchHazard } from './hazards.js';
import { applyFeel } from './time.js';
import { strikeDef } from './combat.js';
import { keeperStep, keeperCapture, releaseKeeperKick } from './keeper.js';
import { switchControl } from './input.js';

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

function pickReceiver(match, p) {
  const pt = p.cmd.passTo;
  if (Number.isInteger(pt) && pt >= 0 && pt < 10 && pt !== p.id && match.players[pt].team === p.team && match.players[pt].state !== 'out') return match.players[pt];
  const a = aimDir(p);
  const T = PS.target;
  let best = null; let bestScore = Infinity;
  let near = null; let nearD = Infinity;
  for (const q of match.players) {
    if (q.team !== p.team || q.id === p.id || q.state === 'out') continue;
    const dx = q.x - p.x; const dz = q.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < T.minDist || d > T.maxDist) continue;
    const ang = Math.abs(wrapAngle(yawOf(dx, dz) - yawOf(a.x, a.z)));
    if (ang <= T.cone) {
      const score = (ang / T.cone) * T.angleWeight + T.distWeight * d;
      if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && q.id < best.id)) { best = q; bestScore = score; }
    } else if (dx * a.x + dz * a.z > 0 && d < nearD) { near = q; nearD = d; }
  }
  return best || near;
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
  if (!q) return 'ground';
  if (holdTicks < IN.passHoldTicks) return 'ground';
  const d = Math.hypot(q.x - p.x, q.z - p.z);
  const lob = (laneBlocked(match, p, q.x, q.z, PS.auto.laneHalfWidth, 99) || d >= PS.auto.lobDistance) && d >= PS.lob.minDist;
  if (lob) return 'lob';
  if (spaceAhead(match, q)) return 'through';
  return 'firm';
}

function startPass(match, p, holdTicks) {
  const q = pickReceiver(match, p);
  const kind = passKind(match, p, q, holdTicks);
  const a = aimDir(p);
  const act = { foot: 'R', contact: PS.startupTicks, done: false, charge: 0, perfect: false, to: q ? q.id : -1, tx: q ? q.x : p.x + a.x * 12, ty: 0, tz: q ? q.z : p.z + a.z * 12 };
  setState(match, p, 'kick', { sub: kind, len: PS.startupTicks + PS.recoveryTicks, act });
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

function releasePass(match, p) {
  const b = match.ball;
  const a = p.act;
  const kind = p.sub;
  const q = a.to >= 0 ? match.players[a.to] : null;
  const pitch = pitchOf(match);
  let tx; let tz; let v0; let vy = 0; let spin = null;
  if (!q) {
    const dir = aimDir(p);
    tx = b.x + dir.x * 12; tz = b.z + dir.z * 12;
    v0 = PS.ground.spaceSpeed;
  } else if (kind === 'lob') {
    let d = Math.hypot(q.x - b.x, q.z - b.z);
    const blocked = laneBlocked(match, p, q.x, q.z, PS.auto.laneHalfWidth, PS.lob.blockerDist);
    const theta = blocked ? PS.lob.angleMax : (d >= PS.lob.flatFromDist && !laneBlocked(match, p, q.x, q.z, PS.auto.laneHalfWidth, 99) ? PS.lob.angleMin : PS.lob.angle);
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
    if (kind === 'through') tx += dirOf(p.team) * p.d.throughLead;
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
  const T = match.teams[p.team];
  if (T.human >= 0 && T.ctrl === p.id && q && !q.isGK) switchControl(match, p.team, q.id, true);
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
function shotAim(match, p) {
  const gx = attackGoalX(p);
  const toGoal = yawOf(gx - p.x, -p.z);
  const facing = Math.abs(wrapAngle(toGoal - p.yaw)) <= SH.aim.facingLimit;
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
  if (isAiControlled(match, p)) sd *= aiDiff(match, p).aimError;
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

function startAerial(match, p, meet, shoot) {
  const gx = attackGoalX(p);
  const backToGoal = Math.abs(wrapAngle(yawOf(gx - p.x, -p.z) - p.yaw)) > AE.overhead.facingAway;
  let sub;
  if (!shoot) sub = 'headerPass';
  else if (backToGoal && meet.y >= AE.overhead.yMin && meet.y <= AE.overhead.yMax) sub = 'overhead';
  else if (meet.y <= AE.volley.yMax) sub = 'volley';
  else sub = 'header';
  const timing = aerialTiming(meet.t);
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

function releaseAerial(match, p) {
  const b = match.ball;
  const a = p.act;
  if (b.mode !== 'free' || Math.hypot(b.x - p.x, b.z - p.z) > 1.2 || b.y > AE.header.yMax + 0.3) {
    emit(match, 'whiff', { by: p.id, kind: p.sub, x: p.x, y: p.y + 1, z: p.z });
    return;
  }
  aerialContest(match, p);
  const T = AE.timing;
  const perfect = a.timing === 'perfect';
  const tScale = perfect ? T.perfectSpeedScale : T.sloppySpeedScale;
  const tErr = perfect ? 1 : T.sloppyErrorScale;
  if (p.sub === 'headerPass') {
    let q = null; let qd = Infinity;
    for (const o of match.players) {
      if (o.team !== p.team || o.id === p.id || o.state === 'out') continue;
      const d = Math.hypot(o.x - b.x, o.z - b.z);
      if (d >= 2 && d < qd) { q = o; qd = d; }
    }
    const tx = q ? q.x : b.x + Math.sin(p.yaw) * 8; const tz = q ? q.z : b.z + Math.cos(p.yaw) * 8;
    const d = Math.hypot(tx - b.x, tz - b.z) || 1;
    const v = Math.min(AE.headerPassMaxSpeed, groundPassSpeed(match, d, PS.ground.arriveSpeed, AE.headerPassMaxSpeed));
    const ux = (tx - b.x) / d; const uz = (tz - b.z) / d;
    ballKick(match, p, { x: ux * v, y: 1.5, z: uz * v }, null, { kind: 'headerPass', foot: 'head', cls: 'header', mag: null });
    b.pass = { from: p.id, to: q ? q.id : -1, kind: 'headerPass', tick: match.simTick, oneTouch: true };
    emit(match, 'pass', { by: p.id, to: q ? q.id : -1, kind: 'headerPass', x: b.x, y: b.y, z: b.z, tx, tz, speed: v, oneTouch: true });
    match.teams[p.team].stats.passes += 1;
    p.rec.passes += 1;
    return;
  }
  const def = AE[p.sub];
  const aim = shotAim(match, p);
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

function startBarge(match, p) {
  const B = CB.barge;
  const dx = Math.sin(p.yaw); const dz = Math.cos(p.yaw);
  setState(match, p, 'barge', { len: B.startup + B.active + B.recovery, act: { startup: B.startup, active: B.active, recovery: B.recovery, hit: false, hits: [], dx, dz, s0: p.speed } });
  spendStamina(p, PL.stamina.costBarge);
  emit(match, 'swing', { by: p.id, kind: 'barge', chain: 0, counter: false, x: p.x, y: p.y + 1.2, z: p.z, dx, dz });
}

function slideScale(match) {
  const ice = pitchHazard(match, 'slide');
  const sand = pitchHazard(match, 'softSand');
  return (ice ? ice.tackleDistScale : 1) * (sand ? sand.slideScale : 1);
}

function startSlide(match, p) {
  const S = CB.slide;
  const a = aimDir(p);
  p.yaw = yawOf(a.x, a.z);
  setState(match, p, 'slide', { len: S.startup + S.active + S.recovery, act: { startup: S.startup, active: S.active, recovery: S.recovery, dx: a.x, dz: a.z, got: 'none', hits: [] } });
  spendStamina(p, PL.stamina.costSlide);
  emit(match, 'swing', { by: p.id, kind: 'slide', chain: 0, counter: false, x: p.x, y: p.y + 0.4, z: p.z, dx: a.x, dz: a.z });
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
  if (buf.b > 0 || buf.a > 0) {
    const meet = aerialMeet(match, p);
    if (meet) { const shoot = buf.b > 0; buf.a = 0; buf.b = 0; startAerial(match, p, meet, shoot); return; }
  }
  if (buf.c > 0 && p.cdDodge <= 0) { buf.c = 0; startDodge(match, p); return; }
  // 발밑으로 오는 공을 기다리는 A · B 는 원터치의 누름이다 (GDD 6.3) — 타격 · 태클로 쓰지 않는다
  if ((buf.a > 0 || buf.b > 0) && expectingBall(match, p)) return;
  if (buf.b > 0) { buf.b = 0; startSlide(match, p); return; }
  if (buf.a > 0) {
    buf.a = 0;
    if (p.sprinting && p.speed >= CB.barge.minSpeed) startBarge(match, p);
    else startStrike(match, p, p.chainExpire > 0 ? p.chain : 0);
  }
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
  if (p.stateTick <= a.startup) setVel(p, a.dx, a.dz, Math.max(a.s0, B.minSpeed));
  else if (p.stateTick <= a.startup + a.active) setVel(p, a.dx, a.dz, Math.max(a.s0, (B.dash / a.active) * 60));
  else { p.vx *= 0.8; p.vz *= 0.8; }
  if (p.stateTick >= p.stateLen) toFree(match, p);
}

function tickSlide(match, p, prev) {
  const a = p.act;
  const S = CB.slide;
  const scale = slideScale(match);
  if (p.stateTick <= a.startup) { /* 달려온 속도 그대로 */ }
  else if (p.stateTick <= a.startup + a.active) {
    const u = (p.stateTick - a.startup) / a.active;
    setVel(p, a.dx, a.dz, (S.speedStart + (S.speedEnd - S.speedStart) * u) * scale);
  } else { p.vx *= 0.5; p.vz *= 0.5; }   // 회복: 누운 채 곧 멈춘다 (태클 거리는 활성 구간의 미끄럼 — GDD 18.1)
  if (crossed(prev, p.stateTick, a.startup + a.active) && a.got === 'none') {
    emit(match, 'tackle', { by: p.id, result: 'whiff', victim: -1, x: p.x, z: p.z });
    p.stateLen += S.whiffRecovery - S.recovery;
  }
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
    if (FREE[p.state]) { drive(match, p, 1, 1); if (!p.scripted) receiverAssist(match, p); }
  }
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
    const long = pass.kind === 'lob' || Math.hypot(passer.x - p.x, passer.z - p.z) >= 20;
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
  const q = pickReceiver(match, p);
  const kind = passKind(match, p, q, p.hold.a);
  const a = aimDir(p);
  setState(match, p, 'kick', {
    sub: kind, len: 1 + PS.recoveryTicks,
    act: { foot: 'R', contact: 1, done: false, charge: 0, perfect: false, to: q ? q.id : -1, tx: q ? q.x : p.x + a.x * 12, ty: 0, tz: q ? q.z : p.z + a.z * 12, oneTouch: true },
  });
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

