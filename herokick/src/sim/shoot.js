// src/sim/shoot.js — 슛 충전 · 발사 · 감아차기(애프터터치), 발리 · 헤딩 · 오버헤드, 크로스 받을 준비 (GDD 6.5 · 6.6 · 6.7, GAMEPLAY_SPEC §3.6 · §3.7).
//
// FOOTBALL2_SPEC 9.2절 0단계에서 actions.js 에서 옮긴 파일(S 흐름의 파일). 함수 몸통은 옮기기 전과 같다(순수 이동).
//   solveShot · forceShot · aerialTiming · crossArmable 는 actions.js 가 다시 내보낸다 (다른 파일의 import 경로 그대로).
//   tickCharge · tickAerial 은 actions.js 의 stepPlayer 가, releaseShot 은 tickKick 이 부른다.
//   watchShot(match)  7장 10단계 뒤(step.js) 날아가는 슛을 지켜보는 자리 — 0단계: nearMiss 감지만(읽기 전용). edge 는 S6 (emitEdge 자리만).
//
// 0단계 사건 계약 (규칙은 그대로, 칸만 채움):
//   shotCharged{by, stage, pf, pt}    pf · pt = 스윗스팟 창(지금 shot.perfectFrom · perfectTo, 40 · 46). p.pf · p.pt 에도 둔다.
//   kick{…, band}                      슛 단계 shotBand(): tap ≤15 · half ≤35 · full · perfect(창) · over(지금 규칙 auto 또는 >overchargeTicks)
//   shot{…, style, grade, band, t, pf, pt, power}   땅 슛 style 'drive' · grade perfect|good|weak|over, 공중 슛 style null · grade = 타이밍
//                                      perfect|ok|sloppy, band · t · pf · pt null. power = speed / p.d.shotMax.
//   b.shot.style · knuckle(false) · wobble(0) 칸.  kick.cls (FEEL F-15): 퍼펙트 땅 슛 kick_perfect · 걷어내기 kick_clear · 오버헤드 overhead ·
//   헤딩 슛 header_shot · 발리 volley · 나머지 슛 kick_shot. 히트스톱 · 슬로는 지금 등급(feelCls)으로 건다.

import { BALANCE } from '../data/index.js';
import { clamp, wrapAngle, crossed } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, modsOf } from './events.js';
import { setState, addKi } from './players.js';
import { ballKick, predictBall, predictPath } from './physics.js';
import { surfaceAt, pitchOf } from './hazards.js';
import { onHumanPass } from './switching.js';
import { groundPassSpeed, lobPassSpeed, pickReceiver, startDodge, startSpin } from './actions.js';
import { dirOf, attackGoalX, yawOf, gauss, isAiControlled, aiDiff, opponentNear, stickOf, aimDir, footFor, drive, setVel, toFree, cineFor } from './acthelp.js';

const PL = BALANCE.player;
const PS = BALANCE.pass;
const SH = BALANCE.shot;
const AE = BALANCE.aerial;
const IN = BALANCE.input;
const F = BALANCE.field;
const KI = BALANCE.ki.gain;
const L = F.halfLength;
const CR = PS.cross;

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

export function launchAngle(match, d, h, v, maxAngle) {
  const pitch = pitchOf(match);
  const k = pitch.airDrag;
  const dd = Math.max(d, 0.5);
  const T = k * dd < 1e-4 ? dd / v : (Math.exp(k * dd) - 1) / (k * v);
  const r = BALANCE.ball.radius;
  return clamp(Math.atan((h - r) / dd + (SH.elevation.gravityComp * pitch.gravity * T * T) / (2 * dd)), SH.elevation.min, maxAngle);
}

export function opponentGK(match, p) {
  return match.players[(1 - p.team) * 5];
}

/** 겨냥점: 골문을 100° 안쪽으로 보고 30 m 안이면 골문, 아니면 보는 방향 (걷어내기). */
export function shotAim(match, p, anyFacing = false) {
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

export function startShotCharge(match, p) {
  setState(match, p, 'charge', { sub: 'shot', act: { max: SH.chargeMaxTicks, perfectFrom: SH.perfectFrom, perfectTo: SH.perfectTo, over: SH.overchargeTicks, kind: null } });
  p.pf = SH.perfectFrom; p.pt = SH.perfectTo;
  emit(match, 'shotCharged', { by: p.id, stage: 'start', pf: p.pf, pt: p.pt });
}

/** 0단계의 슛 단계 (FEEL F-03): 지금 규칙의 perfect · over 를 먼저, 나머지는 누른 틱 t 로 tap(≤15) · half(≤35) · full. */
export function shotBand(t, perfect, over) {
  if (perfect) return 'perfect';
  if (over) return 'over';
  return t <= 15 ? 'tap' : t <= 35 ? 'half' : 'full';
}

/** 단계 → 등급 (FOOTBALL2_SPEC 4.3): tap weak · half · full good · perfect · over. */
export function shotGrade(band) {
  return band === 'tap' ? 'weak' : band === 'half' || band === 'full' ? 'good' : band;
}

export function startShotKick(match, p, holdTicks, auto, oneTouch = false) {
  const t = Math.max(holdTicks, SH.tapTicks);
  const c = Math.min(1, t / SH.chargeMaxTicks);
  const perfect = holdTicks >= SH.perfectFrom && holdTicks <= SH.perfectTo;
  const over = auto || holdTicks > SH.overchargeTicks;
  const aim = shotAim(match, p);
  const xr = p.x * dirOf(p.team);
  const sub = !aim.goal && xr < 0 ? 'clear' : 'shot';
  const contact = oneTouch ? 1 : SH.startupTicks;
  const band = shotBand(t, perfect, over);
  setState(match, p, 'kick', { sub, len: contact + SH.recoveryTicks, act: { foot: 'R', contact, done: false, charge: c, perfect, over, to: -1, tx: aim.tx, ty: 0, tz: aim.tz, goal: aim.goal, oneTouch, t, band, style: 'drive' } });
}

/** debugScenario({type:'shot'}): 공을 가진 p 가 charge(0…1) 만큼 모은 슛을 지금 찬다. */
export function forceShot(match, p, charge) {
  if (!p.hasBall || match.ball.mode !== 'owned') return false;
  startShotKick(match, p, Math.round(clamp(charge, 0, 1) * SH.chargeMaxTicks), false);
  return true;
}

export function shotError(match, p, ux, uz, perfect, over, scale) {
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

/** x = { style, grade, band, t } (0단계 사건 계약의 칸). */
export function finishShot(match, p, kind, c, perfect, over, v, tx, ty, tz, x) {
  const b = match.ball;
  const dist = Math.hypot(tx - b.x, tz - b.z);
  const T = dist / Math.max(v * Math.cos(Math.atan2(b.vy, Math.hypot(b.vx, b.vz))), 1);
  predictBall(match, Math.ceil(T * 60) + 1, PRED);
  const gx = attackGoalX(p);
  const onTarget = Math.abs(PRED.x) >= L - 0.5 && Math.sign(PRED.x) === Math.sign(gx) && Math.abs(PRED.z) <= F.goal.halfWidth && PRED.y <= F.goal.height;
  const style = x && x.style ? x.style : null;
  b.shot = { by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, onTarget, tick: match.simTick, after: SH.aftertouch.ticks, curved: false, style, knuckle: style === 'knuckle', wobble: 0 };
  const st = match.teams[p.team].stats;
  st.shots += 1; p.rec.shots += 1;
  if (onTarget) { st.onTarget += 1; addKi(match, p, KI.shotOnTarget, 'shotOnTarget'); }
  const ground = !!(x && x.band);
  emit(match, 'shot', {
    by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, x: b.x, y: b.y, z: b.z, tx, ty, tz, onTarget, dist,
    style, grade: x ? x.grade : null, band: ground ? x.band : null, t: ground ? x.t : null,
    pf: ground ? p.pf : null, pt: ground ? p.pt : null, power: v / p.d.shotMax,
  });
}

export function releaseShot(match, p) {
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
  const band = a.band || shotBand(Math.max(a.t || 0, SH.tapTicks), a.perfect, a.over);
  ballKick(match, p, { x: ux * hz, y: s.v * Math.sin(th), z: uz * hz }, null, { kind: 'shot', foot, cls: a.perfect ? 'kick_perfect' : 'kick_shot', mag: a.charge, band });
  finishShot(match, p, 'normal', a.charge, a.perfect, a.over, s.v, tx, s.h, tz, { style: a.style || 'drive', grade: shotGrade(band), band, t: a.t == null ? null : a.t });
}

export function releaseClear(match, p) {
  const a = p.act;
  const C = AE.clearance;
  const ux = Math.sin(p.yaw); const uz = Math.cos(p.yaw);
  const v = Math.min(lobPassSpeed(match, C.distance, C.angle), PS.lob.speedMax);
  ballKick(match, p, { x: ux * v * Math.cos(C.angle), y: v * Math.sin(C.angle), z: uz * v * Math.cos(C.angle) }, null, { kind: 'clear', foot: 'R', cls: 'kick_clear', feelCls: 'kick_shot', mag: a.charge, band: a.band || null });
}

/** 감아차기: 슛이 떠난 뒤 30틱 동안 스틱이 공에 회전을 더한다. */
export function aftertouch(match, p) {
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
export function aerialMeet(match, p) {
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
export function armPath(match) {
  const b = match.ball;
  const k = ARM_KEY;
  if (k.match === match && k.tick === match.simTick && k.x === b.x && k.y === b.y && k.z === b.z && k.vx === b.vx && k.vy === b.vy && k.vz === b.vz) return k.n;
  k.match = match; k.tick = match.simTick; k.x = b.x; k.y = b.y; k.z = b.z; k.vx = b.vx; k.vy = b.vy; k.vz = b.vz;
  k.n = predictPath(match, ARM.windowTicks, 1, ARM_PATH);
  return k.n;
}

/** 지금 공이 p 의 동료가 찬, 날아가는 크로스인가. */
export function mateCross(match, p) {
  const b = match.ball;
  const pass = b.pass;
  if (b.mode !== 'free' || b.grounded || !pass || pass.kind !== 'cross' || pass.from < 0 || pass.from === p.id) return false;
  return match.players[pass.from].team === p.team;
}

/** 크로스의 예측 경로 가운데 p 에 수평으로 가장 가까운 높이 맞는 점 { t, x, y, z, d } (arm.radius 밖이면 null). */
export function armPoint(match, p) {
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
export function dropLateAerial(match, pl, buf) {
  if (!(pl.aerSeen >= 0)) return;
  const late = (n) => match.simTick - (IN.bufferTicks - n) - pl.aerSeen <= AE.lateTicks;
  if (buf.b > 0 && late(buf.b)) buf.b = 0;
  if (buf.a > 0 && late(buf.a)) buf.a = 0;
}

export function disarm(pl) {
  pl.aerArm = ''; pl.aerArmT = -1; pl.aerOff = false;
}

/** 준비한 누름의 타이밍: 누른 틱에서 접촉 틱까지가 AERIAL_LEAD ±perfectTicks 면 'perfect', 아니면 'ok'. */
export function armTiming(match, pl, meet) {
  const lead = match.simTick + meet.t - pl.aerArmT;
  return Math.abs(lead - AERIAL_LEAD) <= AE.timing.perfectTicks ? 'perfect' : 'ok';
}

/** 준비한 선수: 만나는 자리가 생기면 공중 동작으로. 들어갔으면 true. 준비가 끝났으면(시간 · 공) 푼다. */
export function armedStep(match, p) {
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
export function armSteer(match, p) {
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
export function aerialNear(match, p) {
  const b = match.ball;
  return b.mode === 'free' && !b.grounded && b.y > AE.minBallY && Math.hypot(b.x - p.x, b.z - p.z) < AE.reach * 2;
}

export function startAerial(match, p, meet, shoot, timingOverride) {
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
export function aerialContest(match, p) {
  const b = match.ball;
  for (const o of match.players) {
    if (o.team === p.team || o.state !== 'aerial' || !o.act || o.act.done) continue;
    if (Math.hypot(o.x - b.x, o.z - b.z) > AE.reach + PL.radius) continue;
    addKi(match, p, KI.aerialWin, 'aerialWin');
    return;
  }
}

export function duelScore(match, p) {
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
export function aerialDuel(match, p) {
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
export function releaseHeaderPass(match, p) {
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
  b.pass = { from: p.id, to: q ? q.id : -1, kind: 'headerPass', tick: match.simTick, oneTouch: true, kickX: b.x, kickZ: b.z, kickTick: match.simTick };
  emit(match, 'pass', { by: p.id, to: q ? q.id : -1, kind: 'headerPass', x: b.x, y: b.y, z: b.z, tx, tz, speed: v, oneTouch: true });
  match.teams[p.team].stats.passes += 1;
  p.rec.passes += 1;
  onHumanPass(match, p, q, tx, tz);
}

export function releaseAerial(match, p, duelDone = false) {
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
  const feelCls = p.sub === 'header' ? 'header' : perfect ? 'kick_perfect' : 'volley';
  const cls = p.sub === 'header' ? 'header_shot' : p.sub === 'overhead' ? 'overhead' : feelCls; // 사건의 cls(FOOTBALL2 4.4) · 히트스톱은 옛 등급(feelCls) 그대로
  ballKick(match, p, { x: ux * hz, y: v * Math.sin(el), z: uz * hz }, null, { kind: p.sub, foot: a.foot === 'head' ? 'head' : 'R', cls, feelCls, mag: 1 });
  finishShot(match, p, p.sub, 1, perfect, false, v, tx, 1.2, tz, { style: null, grade: a.timing, band: null, t: null });
}

export function tickCharge(match, p, prev) {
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
  if (!p.hasBall) { emit(match, 'shotCharged', { by: p.id, stage: 'cancel', pf: p.pf, pt: p.pt }); toFree(match, p); return; }
  if (p.buf.c > 0) {
    p.buf.c = 0;
    emit(match, 'shotCharged', { by: p.id, stage: 'cancel', pf: p.pf, pt: p.pt });
    if (p.cdSpin <= 0) { toFree(match, p); startSpin(match, p); } else { toFree(match, p); startDodge(match, p); }
    return;
  }
  drive(match, p, PL.speed.chargeMoveScale, PL.turn.chargeScale);
  if (crossed(prev, p.stateTick, SH.perfectFrom)) emit(match, 'shotCharged', { by: p.id, stage: 'perfect', pf: p.pf, pt: p.pt });
  if (crossed(prev, p.stateTick, SH.overchargeTicks)) emit(match, 'shotCharged', { by: p.id, stage: 'over', pf: p.pf, pt: p.pt });
  if (pl.relB > 0) { const h = pl.relB; pl.relB = 0; startShotKick(match, p, h, false); return; }
  if (p.stateTick >= SH.autoReleaseTicks) {
    emit(match, 'shotCharged', { by: p.id, stage: 'auto', pf: p.pf, pt: p.pt });
    startShotKick(match, p, Math.round(p.stateTick), true);
  }
}

export function tickAerial(match, p, prev) {
  const a = p.act;
  if (!a.done && crossed(prev, p.stateTick, a.contact)) { a.done = true; releaseAerial(match, p); }
  if (a.done && p.grounded) { p.vx *= 0.8; p.vz *= 0.8; }
  if (p.stateTick >= p.stateLen && p.grounded) toFree(match, p);
}

/**
 * football-2 0단계 C: 날아가는 슛을 매 틱 지켜보는 자리 (step.js 10단계 공 뒤에서 부른다). 지금은 빈 함수 — 상태를 고치지 않는다.
 * S6(FEEL F-08 · F-09)이 여기서 edge(events.emitEdge, 슬로 태그 'edge') · nearMiss(events.emitNearMiss) 를 낸다.
 */
export function watchShot(match) { // eslint-disable-line no-unused-vars
}
