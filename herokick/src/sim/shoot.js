// src/sim/shoot.js — 슛 충전 · 발사 · 감아차기(애프터터치), 발리 · 헤딩 · 오버헤드, 크로스 받을 준비 (GDD 6.5 · 6.6 · 6.7, GAMEPLAY_SPEC §3.6 · §3.7).
//
// FOOTBALL2_SPEC 9.2절 0단계에서 actions.js 에서 옮긴 파일(S 흐름의 파일). 함수 몸통은 옮기기 전과 같다(순수 이동).
//   solveShot · forceShot · aerialTiming · crossArmable 는 actions.js 가 다시 내보낸다 (다른 파일의 import 경로 그대로).
//   tickCharge · tickAerial 은 actions.js 의 stepPlayer 가, releaseShot 은 tickKick 이 부른다.
//   watchShot(match)  7장 10단계 뒤(step.js) 날아가는 슛을 지켜보는 자리 (S6): 테두리 예고 edge · 아까운 슛 nearMiss · 골키퍼 몸막기.
//
// 슛 게이지 (S1, FOOTBALL2_SPEC 4장 — 숫자는 BALANCE.shot):
//   막대 0–66틱. 힘 c = min(1, t/48). 단계 shotBandAt(t, pf, pt): tap ≤15 · half ≤35 · full ≤53 · over ≥54, 스윗스팟 창 [pf, pt] 는 풀보다 먼저 본다.
//   창 sweetWindow(): 가운데 43, 폭 5 + round(4·(슛−1)/9) (슛 1 → 5틱, 5 → 7, 10 → 9), 차지 시작 틱에 1.5 m 안 상대 −2, 지침 −1, 최소 4.
//     차지 시작 틱에 p.pf · p.pt 로 정하고 바꾸지 않는다 (막대의 금색 칸 = act.perfectFrom · perfectTo, act.max = 66).
//   판정하는 값 = 뗀 틱에 막대가 보여 주던 p.stateTick (tickCharge 의 prev). 누른 실제 틱 수(relB)가 아니다 — 슬로 · 선입력으로
//     차지가 늦게 시작돼도 "보이는 대로" 나간다. 차지 중인데 B 가 이미 떨어져 있으면(선입력으로 시작한 탭) 그 틱에 찬다.
//   등급의 효과 gradeOf(): 빠르기 · 골라인 목표 높이 · 찬 순간 회전(앞구름 +, 백스핀 −) · 오차 배율.
//     tap  = weak  v(t)            오차 ×0.8  앞구름 .06·v/r  높이 0.3–0.6 m
//     half = good  v(t)            오차 ×1.0  앞구름 .08·v/r  높이 0.25–0.45 m (깔아차기, style 'low')
//     full = good  v(t)            오차 ×1.0  앞구름 .06·v/r  높이 0.3 + 1.75·c^1.5
//     perfect      min(v·1.12, 최대·1.08)  오차 ×0.4  앞구름 .08·v/r  높이 ≤ 1.9 m (크로스바 아래로 떨어지는 강슛)
//                  골까지 knuckle.minDist(16 m) 이상이면 회전 0 의 무회전(style 'knuckle' — 흔들림은 S2)
//     over         최대            오차 ×1.6  백스핀 .10·v/r  높이 +0.6 m (뜬다), 애프터터치 없음
//   발사각: solveElevation() — physics.simulateLaunch(저항 · 회전)로 골라인 높이를 재며 할선법 solve.iters 번.
//   조준 shotAim(): 사람은 골문 방향과 스틱의 각 φ — |φ| < 12° 는 자동(골키퍼 반대쪽), 아니면 그 쪽 구석으로 (0.55…1.0)·goalHalf.
//     B 와 같은 틱에 스틱을 놓았으면 조금 전의 스틱(acthelp.aimLatched, aimLatchTicks + startupTicks 틱 안).
//     AI(p.ctrl < 0)는 옛 방식 그대로 스틱 z 가 곧 겨냥 z (ai/field.js aimStick 이 A 단계에서 새 규칙으로 옮길 때까지).
//   골키퍼 쪽 효과(keeper.js): 퍼펙트 · 무회전 · 27 m/s 이상은 잡기 대신 쳐내기(gk.hardShot), 땅 슛은 gk.read[단계] 만큼 날아온 뒤에야 읽힌다.
//   애프터터치: 위아래(top)만, 찬 순간 회전에서 ±topMax. 옆은 style 'curl' 슛만(±curlSideScale). 오버차지는 없음.
//   유효 슛 onTarget: physics.predictPath 로 골라인을 지나는 점이 |z| ≤ halfWidth − r · y ≤ height − r.
//
// 사건 (4.4절):
//   shotCharged{by, stage, pf, pt}    stage start · perfect(막대가 창에 들어선 틱) · over · auto · cancel
//   kick{…, band, cls}                 땅 슛: 퍼펙트 kick_perfect, 나머지 kick_shot(정지는 BALANCE.feel.classes.kick_shot.bands[band]).
//                                      걷어내기 kick_clear · 오버헤드 overhead · 헤딩 슛 header_shot · 발리 volley(정확 타이밍 kick_perfect)
//   shot{…, style, grade, band, t, pf, pt, power}   땅 슛 style 'drive' | 'low' | 'knuckle' · grade perfect|good|weak|over, 공중 슛 style null · grade = 타이밍
//   ball.shot 의 새 칸: band · grade · dist(찬 자리–골문) · kx(찬 자리 x) · pre(예고 슬로 '' | 'aerial' | 'save' | 'edge' — 한 슛에 하나, FEEL 1.3) ·
//                       topAdj · adj · wy0(애프터터치) · lvx/lvy/lvz · nm · edge · posted(골대에 맞음) (watchShot)
//
// 연출 계약 (S6, FEEL F-08 · F-09 · F-13 — 슬로는 time.requestSlow 의 태그 SLOW_TAG.aerial / save / edge):
//   edge{by, x, y, z, slow}    edge.ticks 틱 안에 골라인을 지날 슛의 예측 교차점이 골대 · 크로스바 안쪽 inside ~ 바깥 outside(위 over) m,
//                              빠르기 ≥ minSpeed, 골키퍼가 닿지 못함 → 슛마다 한 번. slow = 슬로(.5× 12틱)를 같이 걸었는가(cooldown · 다른 예고 슬로).
//                              들어가는 골 · 골대 · 빗나감에 같은 조건이라 결과를 알려 주지 않는다.
//   nearMiss{by, part, dist, x, y, z}   골라인 평면을 실제로 지난 점이 골문 밖이고 옆으로 nearMiss.wide m, 위로 nearMiss.over m 안.
//                              part = 더 많이 벗어난 쪽 'wide' | 'over', dist = 그 쪽으로 골문 틀을 벗어난 거리(m, 0.01 단위). dist ≤ 0.3 = 골대를 스친 슛.
//                              골대 · 크로스바에 맞은 슛(ballPost 가 그 순간)과 골키퍼가 막은 슛에는 내지 않는다 (FOOTBALL2_SPEC 5.6 의 규칙).
//   save{kind:'block', cls:'gk_block'}   골키퍼 몸에 맞은 슛 (keeper.gkBlock). save.super · catch/parry.strong · 결정 순간 슬로는 keeper.js.
//   오버헤드: 접촉 aerial.slow.overhead.lead 틱 전(늦게 눌렀으면 누른 틱)부터 슬로 (tickAerial).

import { BALANCE } from '../data/index.js';
import { clamp, clamp01, lerp, wrapAngle, crossed } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, emitEdge, emitNearMiss, modsOf } from './events.js';
import { setState, addKi } from './players.js';
import { ballKick, ballRadius, predictPath, simulateLaunch } from './physics.js';
import { requestHitStop, requestSlow, SLOW_TAG } from './time.js';
import { shotFx, strongShot, gkBlock, gkReach } from './keeper.js';
import { surfaceAt, pitchOf } from './hazards.js';
import { onHumanPass } from './switching.js';
import { groundPassSpeed, lobPassSpeed, pickReceiver, startDodge, startSpin } from './actions.js';
import { dirOf, attackGoalX, yawOf, gauss, isAiControlled, aiDiff, opponentNear, stickOf, aimDir, footFor, drive, setVel, toFree, cineFor, aimLatched } from './acthelp.js';

const PL = BALANCE.player;
const PS = BALANCE.pass;
const SH = BALANCE.shot;
const AE = BALANCE.aerial;
const IN = BALANCE.input;
const F = BALANCE.field;
const KI = BALANCE.ki.gain;
const L = F.halfLength;
const CR = PS.cross;
const SW = SH.sweet;
const BALL_R = BALANCE.ball.radius;
const FEEL_CLS = BALANCE.feel.classes;
const DEG = Math.PI / 180;

// ── 슛 (GDD 6.5 · 6.6) ─────────────────────────────────────────────────────────

// 발사각 풀이에 쓰는 임시 값 (상태가 아니다)
const LAUNCH = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
const LOUT = { x: 0, y: 0, z: 0 };

/** 수평 d m 를 가는 데 걸리는 초 (공기 저항만 — 발사각 풀이의 첫 어림). */
function flightTime(match, d, v) {
  const k = pitchOf(match).airDrag;
  return k * d < 1e-4 ? d / v : (Math.exp(k * d) - 1) / (k * v);
}

/** (x0, y0, z0) 에서 (ux, uz) 쪽으로 빠르기 v · 발사각 th · 앞구름 top 으로 찬 공이 수평 d m 를 지날 때의 높이 (simulateLaunch 두 점 사이를 잇는다). */
function heightAt(match, x0, y0, z0, ux, uz, v, th, top, d) {
  const hz = v * Math.cos(th);
  const a = LAUNCH;
  a.x = x0; a.y = y0; a.z = z0;
  a.vx = ux * hz; a.vy = v * Math.sin(th); a.vz = uz * hz;
  a.wx = top * uz; a.wy = 0; a.wz = -top * ux;
  const n = clamp(Math.floor(flightTime(match, d, Math.max(hz, 1)) * 60) - 1, 2, SH.solve.maxTicks);
  simulateLaunch(match, a, n - 1, LOUT);
  const d0 = (LOUT.x - x0) * ux + (LOUT.z - z0) * uz; const h0 = LOUT.y;
  simulateLaunch(match, a, n, LOUT);
  const d1 = (LOUT.x - x0) * ux + (LOUT.z - z0) * uz;
  if (d1 - d0 < 1e-6) return LOUT.y;
  return h0 + ((LOUT.y - h0) * (d - d0)) / (d1 - d0);
}

/**
 * 발사각 (FOOTBALL2 4.3): 공이 수평 d m 앞에서 높이 h 를 지나게. 첫 값은 닫힌 식(저항 + 중력 보정), 그 뒤 physics.simulateLaunch
 * (저항 · 회전 포함)로 높이를 재며 할선법 iters 번 — 오차가 solve.tol 안이면 멈춘다. 결과는 [lo, hi].
 * 낮으면 올리고 높으면 내리는 구간 [a, b] 를 같이 좁혀서, 할선이 구간을 벗어나면(공이 먼저 땅에 튀는 각 등) 구간의 가운데를 쓴다.
 * hi 로도 닿지 않는 높이면 hi (가장 가까운 각) — 먼 거리의 슛은 목표보다 낮게 들어가거나 골문 앞에서 한 번 튄다.
 */
export function solveElevation(match, x0, y0, z0, ux, uz, d, v, top, h, lo, hi, iters = SH.solve.iters) {
  const dd = Math.max(d, 0.5);
  const T = flightTime(match, dd, v);
  let t0 = clamp(Math.atan((h - y0) / dd + (SH.elevation.gravityComp * pitchOf(match).gravity * T * T) / (2 * dd)), lo, hi);
  if (!(iters > 0)) return t0;
  let f0 = heightAt(match, x0, y0, z0, ux, uz, v, t0, top, dd) - h;
  if (Math.abs(f0) <= SH.solve.tol) return t0;
  let a = lo; let b = hi;
  if (f0 < 0) a = t0; else b = t0;
  let t1 = clamp(t0 - f0 / dd, a, b);                 // dy/dθ ≈ d
  for (let i = 1; i < iters && t1 !== t0; i++) {
    const f1 = heightAt(match, x0, y0, z0, ux, uz, v, t1, top, dd) - h;
    if (Math.abs(f1) <= SH.solve.tol) return t1;
    if (f1 < 0) a = Math.max(a, t1); else b = Math.min(b, t1);
    const den = f1 - f0;
    let t2 = Math.abs(den) < 1e-9 ? t1 : t1 - (f1 * (t1 - t0)) / den;
    if (!(t2 >= a && t2 <= b)) t2 = (a + b) / 2;
    t0 = t1; f0 = f1; t1 = t2;
  }
  return t1;
}

/**
 * 충전 c 의 슛(회전 없는 기본 곡선)을 거리 d 의 골문에 보낼 때의 { v, h, theta, T } — 그 경기장의 g · k 로 푼 발사각.
 * simtest physics 와 AI 가 읽는 식. 실제 슛은 단계별 높이 · 회전이 더해진다 (gradeOf · releaseShot).
 */
export function solveShot(match, d, c, shotMax, perfect = false, over = false) {
  let v = SH.speedMin + (shotMax - SH.speedMin) * Math.pow(c, SH.curveExp);
  let h = SH.height.min + SH.height.range * Math.pow(c, SH.height.exp);
  if (perfect) { v = Math.min(v * SH.perfectSpeedScale, shotMax * SH.perfectSpeedCap); h = Math.min(h, SH.perfectMaxHeight); }
  if (over) { v = shotMax; h += SH.overHeightAdd; }
  const dd = Math.max(d, 0.5);
  const theta = solveElevation(match, L - dd, BALL_R, 0, 1, 0, dd, v, 0, h, SH.elevation.min, SH.elevation.maxBase + SH.elevation.maxPerCharge * c);
  return { v, h, theta, T: flightTime(match, dd, v) };
}

export function opponentGK(match, p) {
  return match.players[(1 - p.team) * 5];
}

/**
 * 겨냥점: 골문을 100° 안쪽으로 보고 30 m 안이면 골문, 아니면 보는 방향 (걷어내기).
 * 골문 안의 z (FOOTBALL2 4.3 조준 결함 고치기): 사람은 골문 방향과 스틱의 각 φ 로 — 스틱 중립이거나 |φ| < straightDeg(골문 쪽으로 그냥 민 것)면
 * 골키퍼 반대쪽 autoSide, 아니면 민 쪽 구석으로 (innerFrac … 1)·goalHalf. 스틱을 B 와 함께 놓았으면 조금 전의 스틱(acthelp.aimLatched).
 * AI 는 스틱 z 가 곧 겨냥 z (옛 방식).
 */
export function shotAim(match, p, anyFacing = false) {
  const gx = attackGoalX(p);
  const toGoal = yawOf(gx - p.x, -p.z);
  const facing = anyFacing || Math.abs(wrapAngle(toGoal - p.yaw)) <= SH.aim.facingLimit;
  const dist = Math.hypot(gx - p.x, p.z);
  if (facing && dist <= SH.aim.maxAssistDist) {
    const A = SH.aim;
    const s = stickOf(p);
    let sx = s.x; let sz = s.z;
    let auto = s.m < IN.aimNeutral;
    if (auto && p.ctrl >= 0) {
      // B 와 같은 틱에 방향키를 놓는 습관(패스 · 크로스와 같은 규칙): 조금 전까지 밀던 방향을 쓴다. 차는 틱(startupTicks 뒤)의 다시 겨냥까지 덮는다
      const la = aimLatched(match, p, IN.aimLatchTicks + SH.startupTicks);
      if (la.stick) { sx = la.x; sz = la.z; auto = false; }
    }
    let tz = 0;
    if (!auto) {
      if (p.ctrl < 0) tz = clamp(s.z / Math.max(s.m, 1e-6) * Math.min(1, s.m), -1, 1) * A.goalHalf;
      else {
        const dd = Math.max(dist, 1e-6);
        const gdx = (gx - p.x) / dd; const gdz = -p.z / dd;
        const phi = Math.atan2((sz * gdx - sx * gdz) * dirOf(p.team), sx * gdx + sz * gdz);   // + = +z 쪽 구석
        const off = Math.abs(phi) - A.straightDeg * DEG;
        if (off < 0) auto = true;
        else tz = Math.sign(phi) * (A.innerFrac + (1 - A.innerFrac) * Math.min(1, off / (A.spanDeg * DEG))) * A.goalHalf;
      }
    }
    if (auto) {
      const gk = opponentGK(match, p);
      const side = gk.z > 0.05 ? -1 : gk.z < -0.05 ? 1 : (p.z >= 0 ? -1 : 1);
      tz = side * A.autoSide;
    }
    return { goal: true, tx: gx, tz };
  }
  return { goal: false, tx: p.x + Math.sin(p.yaw) * 20, tz: p.z + Math.cos(p.yaw) * 20 };
}

// ── 스윗스팟 · 단계 (FOOTBALL2 4.1 · 4.2) ─────────────────────────────────────

/** 스윗스팟 폭(틱): 슛 스탯 1 → base, 10 → base + perStat. 압박 −pressCut, 지침 −tiredCut, 최소 min. */
export function sweetWidth(shotStat, pressed, tired) {
  let w = SW.base + Math.round((SW.perStat * (shotStat - 1)) / 9);
  if (pressed) w -= SW.pressCut;
  if (tired) w -= SW.tiredCut;
  return Math.max(SW.min, w);
}

/** 폭 w 의 창이 시작하는 틱 (끝 = 시작 + w − 1). */
export function sweetFrom(w) {
  return SW.centre - Math.floor((w - 1) / 2);
}

/** 이 선수의 지금 스윗스팟 창을 p.pf · p.pt 에 둔다 — 차지 시작 틱(또는 차지 없이 차는 슛의 그 틱)에 한 번. */
export function sweetWindow(match, p) {
  const w = sweetWidth(p.stats.shot, opponentNear(match, p, SW.pressRadius), p.exhausted || p.stamina < SW.tiredStamina);
  p.pf = sweetFrom(w); p.pt = p.pf + w - 1;
}

export function startShotCharge(match, p) {
  sweetWindow(match, p);
  // act.max = 막대의 끝(자동 발사 틱): HUD · 머리 위 막대가 p.stateTick / act.max 로 채우고 perfectFrom · perfectTo 로 금색 칸을 그린다
  setState(match, p, 'charge', { sub: 'shot', act: { max: SH.autoReleaseTicks, perfectFrom: p.pf, perfectTo: p.pt, over: SH.overchargeTicks, kind: null } });
  emit(match, 'shotCharged', { by: p.id, stage: 'start', pf: p.pf, pt: p.pt });
}

/** 단계 (FEEL F-03): perfect · over 를 먼저, 나머지는 누른 틱 t 로 tap(≤ bands.tapTo) · half(≤ bands.halfTo) · full. */
export function shotBand(t, perfect, over) {
  if (perfect) return 'perfect';
  if (over) return 'over';
  return t <= SH.bands.tapTo ? 'tap' : t <= SH.bands.halfTo ? 'half' : 'full';
}

/** 누른 틱 t 와 창 [pf, pt] 로 본 단계 — 0…66 의 모든 틱이 정확히 한 단계다 (창은 풀보다 먼저, 그 다음 오버). */
export function shotBandAt(t, pf, pt) {
  return shotBand(Math.max(t, SH.tapTicks), t >= pf && t <= pt, t >= SH.overchargeTicks);
}

/** 단계 → 등급 (FOOTBALL2_SPEC 4.3): tap weak · half · full good · perfect · over. */
export function shotGrade(band) {
  return band === 'tap' ? 'weak' : band === 'half' || band === 'full' ? 'good' : band;
}

const GRADE = { v: 0, h: 0, top: 0, err: 1 };

/**
 * 단계의 효과 (FOOTBALL2 4.3 표): 빠르기 v · 골라인 목표 높이 h · 찬 순간 앞구름 top(rad/s, − 는 백스핀) · 오차 배율 err.
 * 같은 임시 객체를 돌려준다 (부른 쪽이 바로 읽는다).
 */
export function gradeOf(band, t, c, shotMax) {
  const g = GRADE;
  const base = SH.speedMin + (shotMax - SH.speedMin) * Math.pow(c, SH.curveExp);
  const full = SH.height.min + SH.height.range * Math.pow(c, SH.height.exp);
  const B2 = SH.bands;
  let spin = SH.spin.full;
  g.v = base; g.h = full; g.err = 1;
  if (band === 'tap') {
    g.h = lerp(SH.weakHeight[0], SH.weakHeight[1], clamp01((t - SH.tapTicks) / Math.max(1, B2.tapTo - SH.tapTicks)));
    g.err = SH.weakErrorScale; spin = SH.spin.weak;
  } else if (band === 'half') {
    g.h = lerp(SH.lowHeight[0], SH.lowHeight[1], clamp01((t - B2.tapTo - 1) / Math.max(1, B2.halfTo - B2.tapTo - 1)));
    spin = SH.spin.low;
  } else if (band === 'perfect') {
    g.v = Math.min(base * SH.perfectSpeedScale, shotMax * SH.perfectSpeedCap);
    g.h = Math.min(full, SH.perfectMaxHeight); spin = SH.spin.perfect;
  } else if (band === 'over') {
    g.v = shotMax; g.h = full + SH.overHeightAdd; spin = SH.spin.over;
  }
  g.top = (spin * g.v) / BALL_R;
  return g;
}

/**
 * 땅 슛의 종류 (S1): 반 단계 = 깔아차기 'low', 퍼펙트 + 골까지 knuckle.minDist m 이상 = 무회전 'knuckle'(회전 없이 찬다 — 흔들림은 S2),
 * 나머지 'drive'. 감아차기 · 칩은 S2 가 여기에 더한다.
 */
function groundStyle(band, dist) {
  if (band === 'half') return 'low';
  return band === 'perfect' && dist >= SH.knuckle.minDist ? 'knuckle' : 'drive';
}

/** holdTicks = 뗀 틱에 막대가 보여 주던 값. auto = 끝까지 모아 저절로 나간 슛(언제나 오버). */
export function startShotKick(match, p, holdTicks, auto, oneTouch = false) {
  if (p.state !== 'charge' || p.sub !== 'shot') sweetWindow(match, p);   // 차지 없이 차는 슛(원터치 · forceShot)도 그 선수의 창으로 본다
  const t = Math.max(holdTicks, SH.tapTicks);
  const c = Math.min(1, t / SH.chargeMaxTicks);
  const perfect = !auto && holdTicks >= p.pf && holdTicks <= p.pt;
  const over = !perfect && (auto || holdTicks >= SH.overchargeTicks);
  const aim = shotAim(match, p);
  const xr = p.x * dirOf(p.team);
  const sub = !aim.goal && xr < 0 ? 'clear' : 'shot';
  const contact = oneTouch ? 1 : SH.startupTicks;
  const band = shotBand(t, perfect, over);
  setState(match, p, 'kick', { sub, len: contact + SH.recoveryTicks, act: { foot: 'R', contact, done: false, charge: c, perfect, over, to: -1, tx: aim.tx, ty: 0, tz: aim.tz, goal: aim.goal, oneTouch, t, band, style: null } });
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

const PATH = [];
const VEL = { x: 0, y: 0, z: 0 };
const SPIN = { x: 0, y: 0, z: 0 };
const IDS = [0, -1];

/**
 * 유효 슛인가 (FOOTBALL2 4.3): 지금 찬 공의 예측 경로(저항 · 회전 · 튐 · 골대 포함)가 onTarget.maxTicks 안에 상대 골라인을
 * 골문 안(|z| ≤ halfWidth − r, y ≤ height − r)으로 지나는가. 골문 밖으로 가는 공은 벽에 막혀 골라인을 넘지 못한다.
 */
function predictOnTarget(match, sgn) {
  const b = match.ball;
  const n = predictPath(match, SH.onTarget.maxTicks, 1, PATH);
  const r = ballRadius(b);
  let px = b.x; let py = b.y; let pz = b.z;
  for (let k = 0; k < n; k++) {
    const q = PATH[k];
    if (q.x * sgn >= L) {
      const f = clamp01((L - px * sgn) / Math.max(1e-9, (q.x - px) * sgn));
      return Math.abs(pz + (q.z - pz) * f) <= F.goal.halfWidth - r && py + (q.y - py) * f <= F.goal.height - r;
    }
    px = q.x; py = q.y; pz = q.z;
  }
  return false;
}

/** x = { style, grade, band, t, pre } (사건 계약의 칸 · pre = 이미 건 예고 슬로). */
export function finishShot(match, p, kind, c, perfect, over, v, tx, ty, tz, x) {
  const b = match.ball;
  const dist = Math.hypot(tx - b.x, tz - b.z);
  const onTarget = predictOnTarget(match, dirOf(p.team));
  const style = x && x.style ? x.style : null;
  const ground = !!(x && x.band);
  b.shot = {
    by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, onTarget, tick: match.simTick, after: SH.aftertouch.ticks, curved: false,
    style, knuckle: style === 'knuckle', wobble: 0,
    band: ground ? x.band : null, grade: x ? x.grade : null, dist, kx: b.x, pre: x && x.pre ? x.pre : '', posted: false,
    topAdj: 0, adj: 0, wy0: b.wy, lvx: b.vx, lvy: b.vy, lvz: b.vz, nm: false, edge: false,
  };
  const st = match.teams[p.team].stats;
  st.shots += 1; p.rec.shots += 1;
  if (onTarget) { st.onTarget += 1; addKi(match, p, KI.shotOnTarget, 'shotOnTarget'); }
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
  const t = a.t == null ? Math.round(a.charge * SH.chargeMaxTicks) : a.t;
  const band = a.band || shotBand(Math.max(t, SH.tapTicks), a.perfect, a.over);
  const g = gradeOf(band, t, a.charge, p.d.shotMax);
  const style = a.style || groundStyle(band, a.goal ? d : 0);       // 종류는 차는 틱의 거리로 (보는 방향으로 차는 슛은 무회전이 아니다)
  const v = g.v; const h = g.h;
  const top = style === 'knuckle' ? 0 : g.top;
  const y0 = Math.max(b.y, ballRadius(b));
  // 골문을 겨눈 슛만 할선법으로 푼다. 보는 방향으로 차는 슛(골문을 등짐 · 30 m 밖)은 20 m 앞을 겨눈 첫 어림 그대로
  let hi = SH.elevation.maxBase + SH.elevation.maxPerCharge * a.charge;
  if (band === 'half') hi = Math.min(hi, SH.elevation.lowMax);          // 깔아차기는 뜨지 않는다: 멀면 땅에 맞고 미끄러져 간다
  const theta = solveElevation(match, b.x, y0, b.z, ux, uz, d, v, top, h, SH.elevation.min, hi, a.goal ? SH.solve.iters : 0);
  const err = shotError(match, p, ux, uz, a.perfect, a.over, g.err);
  const ang = yawOf(ux, uz) + err.h;
  const th = Math.max(0, theta + err.v);
  ux = Math.sin(ang); uz = Math.cos(ang);
  const hz = v * Math.cos(th);
  const foot = footFor(p, ux, uz);
  a.foot = foot;
  VEL.x = ux * hz; VEL.y = v * Math.sin(th); VEL.z = uz * hz;
  SPIN.x = top * uz; SPIN.y = 0; SPIN.z = -top * ux;
  // 정지(FEEL 1.3 · F-03): 퍼펙트는 kick_perfect 등급 그대로, 나머지는 kick_shot 의 단계 표(bands)
  const bd = a.perfect ? null : FEEL_CLS.kick_shot && FEEL_CLS.kick_shot.bands ? FEEL_CLS.kick_shot.bands[band] : null;
  ballKick(match, p, VEL, SPIN, { kind: 'shot', foot, cls: a.perfect ? 'kick_perfect' : 'kick_shot', feelCls: bd ? null : undefined, mag: a.charge, band });
  if (bd && match.phase === 'play') { IDS[0] = p.id; requestHitStop(match, bd.hitStop, bd.scope === 'global' ? 'global' : 'local', IDS); }
  finishShot(match, p, 'normal', a.charge, a.perfect, a.over, v, tx, h, tz, { style, grade: shotGrade(band), band, t: a.t == null ? null : a.t });
}

export function releaseClear(match, p) {
  const a = p.act;
  const C = AE.clearance;
  const ux = Math.sin(p.yaw); const uz = Math.cos(p.yaw);
  const v = Math.min(lobPassSpeed(match, C.distance, C.angle), PS.lob.speedMax);
  ballKick(match, p, { x: ux * v * Math.cos(C.angle), y: v * Math.sin(C.angle), z: uz * v * Math.cos(C.angle) }, null, { kind: 'clear', foot: 'R', cls: 'kick_clear', mag: a.charge, band: a.band || null });
}

/**
 * 애프터터치 (FOOTBALL2 4.3): 슛이 떠난 뒤 aftertouch.ticks 틱 동안 스틱이 공의 회전을 조금 바꾼다.
 * 위아래(top): 스틱을 공이 가는 쪽으로 = 떨어뜨리기, 반대로 = 띄우기 — 찬 순간 회전에서 ±topMax 까지.
 * 옆: 감아차기(style 'curl')만, 찬 순간 옆 회전의 ±curlSideScale 까지. 오버차지(빗맞은 공)는 조절할 수 없다(overScale).
 */
export function aftertouch(match, p) {
  const b = match.ball;
  const s = b.shot;
  if (!s || s.by !== p.id || b.mode !== 'free' || s.after <= 0) return;
  const A = SH.aftertouch;
  const scale = s.over ? A.overScale : 1;
  if (!(scale > 0)) return;
  const st = stickOf(p);
  if (st.m < IN.aimNeutral) return;
  const sp = Math.hypot(b.vx, b.vz);
  if (sp < 1) return;
  const ux = b.vx / sp; const uz = b.vz / sp;
  const side = st.x * -uz + st.z * ux;
  const along = st.x * ux + st.z * uz;
  if (s.style === 'curl' && s.wy0) {
    const lim = Math.abs(s.wy0) * A.curlSideScale;
    const adj = clamp((s.adj || 0) - side * A.sidePerTick * scale, -lim, lim);
    b.wy += adj - (s.adj || 0); s.adj = adj;
  }
  const was = s.topAdj || 0;
  const now = clamp(was + along * A.topPerTick * scale, -A.topMax, A.topMax);
  if (now !== was) { b.wx += (now - was) * uz; b.wz -= (now - was) * ux; s.topAdj = now; }
  if (!s.curved && Math.abs(b.wy) >= A.curveSpin) {
    s.curved = true;
    emit(match, 'curve', { by: p.id, side: b.wy < 0 ? 1 : -1, top: Math.round((b.wx * uz - b.wz * ux) * 100) / 100 });
  }
}

// ── 발리 · 헤딩 (GDD 6.7, 첫 형태) ─────────────────────────────────────────────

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
  const AA = AE.aim;
  // 공이 뜬 자리에서 골라인의 aim.height 로 — 땅 슛과 같은 할선법 (FOOTBALL2 4.3: 모든 슛의 발사각)
  const th = solveElevation(match, b.x, b.y, b.z, ux, uz, d, v, 0, AA.height, AA.elMin, AA.solveMax);
  const err = shotError(match, p, ux, uz, false, false, def.errorScale * tErr);
  const ang = yawOf(ux, uz) + err.h;
  const el = clamp(th + err.v, AA.elMin, AA.elMax);
  ux = Math.sin(ang); uz = Math.cos(ang);
  const hz = v * Math.cos(el);
  // 사건의 cls = 시간의 등급 (FOOTBALL2 4.4 · FEEL 1.3): 헤딩 슛 header_shot · 오버헤드 overhead · 발리 volley(정확 타이밍 kick_perfect)
  const cls = p.sub === 'header' ? 'header_shot' : p.sub === 'overhead' ? 'overhead' : perfect ? 'kick_perfect' : 'volley';
  VEL.x = ux * hz; VEL.y = v * Math.sin(el); VEL.z = uz * hz;
  ballKick(match, p, VEL, null, { kind: p.sub, foot: a.foot === 'head' ? 'head' : 'R', cls, mag: 1 });
  finishShot(match, p, p.sub, 1, perfect, false, v, tx, AA.height, tz, { style: null, grade: a.timing, band: null, t: null, pre: a.slow ? 'aerial' : '' });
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
  // 뗌: 판정하는 값은 뗀 틱에 막대가 보여 주던 값(prev) — 누른 실제 틱 수(relB)가 아니다. B 가 이미 떨어져 있는 차지(선입력 탭)도 여기서 찬다
  if (pl.relB > 0 || !p.cmd.b) { pl.relB = 0; startShotKick(match, p, Math.round(prev), false); return; }
  if (crossed(prev, p.stateTick, p.pf)) emit(match, 'shotCharged', { by: p.id, stage: 'perfect', pf: p.pf, pt: p.pt });
  if (crossed(prev, p.stateTick, SH.overchargeTicks)) emit(match, 'shotCharged', { by: p.id, stage: 'over', pf: p.pf, pt: p.pt });
  if (p.stateTick >= SH.autoReleaseTicks) {
    emit(match, 'shotCharged', { by: p.id, stage: 'auto', pf: p.pf, pt: p.pt });
    startShotKick(match, p, Math.round(p.stateTick), true);
  }
}

/** 공중 슛의 예고 슬로 (FEEL F-13, 태그 'aerial'): 접촉 lead 틱 전부터 — 늦게 눌렀으면 누른 틱부터. 한 동작에 한 번. */
function aerialSlow(match, p, a) {
  const S = AE.slow[p.sub];
  if (!S || p.stateTick < a.contact - S.lead) return;
  a.slow = true;
  if (match.phase !== 'play') return;
  const sm = FEEL_CLS[p.sub] && FEEL_CLS[p.sub].slowmo;
  requestSlow(match, sm ? sm.scale : S.scale, sm ? sm.ticks : S.ticks, SLOW_TAG.aerial, -1);
}

export function tickAerial(match, p, prev) {
  const a = p.act;
  if (!a.done && !a.slow) aerialSlow(match, p, a);
  if (!a.done && crossed(prev, p.stateTick, a.contact)) { a.done = true; releaseAerial(match, p); }
  if (a.done && p.grounded) { p.vx *= 0.8; p.vz *= 0.8; }
  if (p.stateTick >= p.stateLen && p.grounded) toFree(match, p);
}

// ── 날아가는 슛 지켜보기 (S6, FEEL F-08 · F-09) ───────────────────────────────

const CROSS_EPS = 0.005;   // 한 틱 안의 저항으로 줄어드는 거리(약 2 mm)보다 조금 넉넉한 여유 — 측정 오차이지 균형 값이 아니다

function eventThisTick(match, type) {
  for (const e of match.events) if (e.type === type) return true;
  return false;
}

/**
 * 테두리 예고 (FEEL F-09): 골라인까지 edge.ticks 틱 안인 슛의 예측 교차점이 골문 틀 근처(안쪽 inside ~ 바깥 outside, 위 over)이고
 * 빠르기 ≥ minSpeed, 골키퍼가 닿지 못하면 edge 사건 — 한 슛에 한 번. 다른 예고 슬로가 없고 cooldown 이 지났으면 슬로도 건다.
 * 들어가는 골 · 골대 · 빗나감 어느 쪽이든 같은 조건이다 (결과를 미리 알려 주지 않는다).
 */
function edgeCheck(match, s, sgn, plane) {
  const b = match.ball;
  const E = SH.edge;
  if (Math.hypot(b.vx, b.vy, b.vz) < E.minSpeed) return;
  // 예측 경로에서 골라인 평면(공 중심 x = L − r)에 닿는 점: 평면 앞 마지막 두 점을 이어 늘인다 (벽에 튄 뒤의 점은 쓰지 않는다)
  const n = predictPath(match, E.ticks + 2, 1, PATH);
  let x0 = b.x; let y0 = b.y; let z0 = b.z;
  let vx = b.vx / 60; let vy = b.vy / 60; let vz = b.vz / 60;
  let t = 0;
  for (let k = 0; k < n; k++) {
    const q = PATH[k];
    if (q.x * sgn >= plane - 1e-6 || (q.x - x0) * sgn <= 0) break;
    vx = q.x - x0; vy = q.y - y0; vz = q.z - z0;
    x0 = q.x; y0 = q.y; z0 = q.z; t = q.t;
  }
  if (vx * sgn <= 1e-6) return;
  const f = (plane - x0 * sgn) / (vx * sgn);
  const cz = z0 + vz * f; const cy = y0 + vy * f;
  const zOut = Math.abs(cz) - F.goal.halfWidth; const yOut = cy - F.goal.height;
  if (zOut > E.outside || yOut > E.over || (zOut < -E.inside && yOut < -E.inside)) return;
  const gk = match.players[(1 - s.team) * 5];
  if (gk && gk.state !== 'out' && gkReach(match, gk, cz, cy, t + f)) return;
  const fx = shotFx(match);
  const slow = !s.pre && match.phase === 'play' && match.simTick - fx.edgeT >= E.cooldown;
  const ev = emitEdge(match, s.by, sgn * plane, cy, cz);
  ev.slow = slow;
  if (slow) {
    requestSlow(match, E.scale, E.slowTicks, SLOW_TAG.edge, -1);
    s.pre = 'edge';
    fx.edgeT = match.simTick;
  }
}

/**
 * 날아가는 슛을 매 틱 지켜본다 (step.js 10단계 공 뒤). 공 · 선수의 운동은 건드리지 않는다 — 사건 · 슬로 요청 · 기록만.
 *   몸막기   지난 틱까지 살아 있던 슛이 이번 틱에 골키퍼 몸에 맞아 끝났으면(손이 아님) keeper.gkBlock → save{kind:'block'}.
 *   edge      골라인 edge.ticks 틱 앞에서 한 번 본다 (edgeCheck).
 *   nearMiss  공이 골라인 평면에 닿은 틱: 닿은 점이 골문 밖이고 옆 nearMiss.wide · 위 nearMiss.over m 안이면 낸다 (한 슛에 한 번).
 */
export function watchShot(match) {
  const b = match.ball;
  const fx = shotFx(match);
  const s = b.shot;
  if (!s || b.mode !== 'free') {
    if (fx.live) {
      fx.live = false;
      // 이번 틱에 슛이 몸에 맞아 끝났고(actions.bodies 의 ballBody{block}) 그 몸이 막는 쪽 골키퍼면 선방으로 친다
      if (!s && fx.saveTick !== match.simTick) {
        for (const e of match.events) {
          if (e.type !== 'ballBody' || !e.block) continue;
          const gk = match.players[e.victim];
          if (gk && gk.isGK && gk.team !== fx.team) gkBlock(match, gk, fx);
          break;
        }
      }
    }
    return;
  }
  if (s.lvx === undefined) { s.lvx = b.vx; s.lvy = b.vy; s.lvz = b.vz; s.nm = false; s.edge = false; s.posted = false; if (s.pre === undefined) s.pre = ''; }
  const sgn = dirOf(s.team);
  const plane = L - ballRadius(b);
  // 골대 · 크로스바에 맞은 슛: 그 순간이 ballPost 다. 뒤의 일(튀어나온 공을 잡음, 골라인 밖으로 나감)은 강슛 선방도 아까운 슛도 아니다.
  if (!s.posted && eventThisTick(match, 'ballPost')) { s.posted = true; s.nm = true; }
  if (!s.nm) {
    const bx = b.x * sgn;
    const vxs = s.lvx * sgn;
    // 골라인 평면에 닿았는가: 지금 자리, 또는 지난 틱의 자리 · 빠르기로 이번 틱에 닿았을 자리 (골문 밖이면 벽에 튀어 이미 돌아와 있다)
    if (bx >= plane - 1e-6 || (vxs > 0 && b.px * sgn + (vxs * b.ts) / 60 >= plane - CROSS_EPS)) {
      s.nm = true;
      const f = vxs > 1e-6 ? Math.max(0, (plane - b.px * sgn) / vxs) : 0;
      const cz = b.pz + s.lvz * f; const cy = b.py + s.lvy * f;
      const zOut = Math.abs(cz) - F.goal.halfWidth; const yOut = cy - F.goal.height;
      const NM = SH.nearMiss;
      if ((zOut > 0 || yOut > 0) && zOut <= NM.wide && yOut <= NM.over) {
        const over = Math.max(0, yOut) * NM.wide >= Math.max(0, zOut) * NM.over;
        emitNearMiss(match, s.by, over ? 'over' : 'wide', Math.round(Math.max(0, over ? yOut : zOut) * 100) / 100, sgn * plane, cy, cz);
      }
    } else if (!s.edge) {
      const vxs = b.vx * sgn;
      if (vxs > 1e-6 && ((plane - bx) / vxs) * 60 <= SH.edge.ticks) { s.edge = true; edgeCheck(match, s, sgn, plane); }
    }
  }
  s.lvx = b.vx; s.lvy = b.vy; s.lvz = b.vz;
  fx.live = true; fx.tick = s.tick; fx.by = s.by; fx.team = s.team; fx.on = !!s.onTarget; fx.sup = strongShot(s);
  fx.sp = Math.hypot(b.vx, b.vy, b.vz);
}
