// src/sim/shoot.js — 슛 충전 · 발사 · 감아차기(애프터터치), 발리 · 헤딩 · 오버헤드, 크로스 받을 준비 (GDD 6.5 · 6.6 · 6.7, GAMEPLAY_SPEC §3.6 · §3.7).
//# allFunctionsCalledOnLoad
//
// FOOTBALL2_SPEC 9.2절 0단계에서 actions.js 에서 옮긴 파일(S 흐름의 파일). 함수 몸통은 옮기기 전과 같다(순수 이동).
//   solveShot · forceShot · aerialTiming · crossArmable 는 actions.js 가 다시 내보낸다 (다른 파일의 import 경로 그대로).
//   tickCharge · tickAerial 은 actions.js 의 stepPlayer 가, releaseShot 은 tickKick 이 부른다.
//   watchShot(match)  7장 10단계 뒤(step.js) 날아가는 슛을 지켜보는 자리 (S6): 테두리 예고 edge · 아까운 슛 nearMiss · 골키퍼 몸막기.
//
// 슛 게이지 (S1, FOOTBALL2_SPEC 4장 — 숫자는 BALANCE.shot):
//   막대 0–54틱 (PLAY3 2.4). 힘 c = min(1, t/36). 단계 shotBandAt(t, pf, pt): tap ≤10 · half ≤22 · full ≤41 · over ≥42, 스윗스팟 창 [pf, pt] 는 풀보다 먼저 본다.
//   창 sweetWindow(): 가운데 31, 폭 7 + round(4·(슛−1)/9) (슛 1 → 7틱, 5 → 9, 10 → 11), 차지 시작 틱에 1.5 m 안 상대 −2, 지침 −1, 골까지 18 m 를 넘으면 2 m 마다 −1(range.js goldCut), 최소 4.
//     차지 시작 틱에 p.pf · p.pt 로 정하고 바꾸지 않는다 (막대의 금색 칸 = act.perfectFrom · perfectTo, act.max = 54).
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
//   조준 shotAim(): 사람은 골문 방향과 스틱의 각 φ — |φ| < 30° 는 자동(골키퍼 반대쪽), 아니면 그 쪽 구석으로 (0.8…1.0)·goalHalf.
//     B 와 같은 틱에 스틱을 놓았으면 조금 전의 스틱(acthelp.aimLatched, aimLatchTicks + startupTicks 틱 안).
//     AI(p.ctrl < 0)는 옛 방식 그대로 스틱 z 가 곧 겨냥 z (ai/field.js aimStick 이 A 단계에서 새 규칙으로 옮길 때까지).
//   골키퍼 쪽 효과(keeper.js): 퍼펙트 · 무회전 · 27 m/s 이상은 잡기 대신 쳐내기(gk.hardShot), 땅 슛은 gk.read[단계] 만큼 날아온 뒤에야 읽힌다.
//   애프터터치: 위아래(top)만, 찬 순간 회전에서 ±topMax. 옆은 style 'curl' 슛만(±curlSideScale). 오버차지는 없음.
//   유효 슛 onTarget: physics.predictPath 로 골라인을 지나는 점이 |z| ≤ halfWidth − r · y ≤ height − r.
//
// 슛 종류 (S2 · S3, FOOTBALL2_SPEC 5장 — 숫자는 BALANCE.shot.curl · chip · knuckle · low, BALANCE.aerial):
//   땅 슛 style: 'drive' 기본 · 'low' 반 단계(축구게임식은 뗄 때 스틱을 골문 반대로 당겨도) · 'knuckle' 퍼펙트 + 16 m 밖(회전 0 + physics.setWobble 의 흔들림)
//     'curl' 감아차기: 차지 중 C(사람, curl.minTicks 뒤 — 그 전의 C 는 지금처럼 취소 → 스핀) · cmd.shotMod 'curl' · 보조 단추(core.pl.fbMod)를 누른 채 뗌.
//            옆 회전 ±(38 + 12·(기술−1)/9) rad/s, 겨냥한 구석의 골대 바깥으로 출발해 휘어 들어온다 (curlYaw: 좌우 각을 할선법으로).
//     'chip' 칩슛(킥 sub 'chip'): 차지 중 A(input.js 가 cmd.shotMod 'chip' 으로) · 보조 단추. 골키퍼 위로 넘겨 골라인 앞 0.5–2 m 에 떨어뜨린다 (solveChip).
//     감아차기 · 칩은 누른 틱에 차는 동작이 시작되고(styleStartup 4틱 뒤 접촉) 등급은 그 틱의 막대 값. 차지 minTicks 전의 shotMod 는 그 틱까지 기다린다.
//   공중 슛(B) startAerial 의 차례: 오버헤드(등짐 100° 또는 스틱 당김 120° + 등짐 70°) → 다이빙 헤딩(낮은 공 0.4–1.0 m 에 달려들기 1.2–2.4 m)
//     → 가위차기(옆에서 오는 0.6–1.4 m 공) → 헤딩(1.2 m 위) → 발리. 다이빙 헤딩은 찬 뒤 40틱 엎드렸다 18틱 일어난다(상태 aerial 그대로).
//   전용 패스 단추 (부록 B.5 — input.js 가 core.pl[id].fbK/fbH/fbT 로 요청을 두고 armSteer 고리가 자유 상태 + 공을 가진 틱에 찬다):
//     'ground' · 'firm' 짧은/센 패스(축구게임식 A) · 'lob' 로빙(누른 길이 = 거리, 크로스 구역이면 크로스) · 'through' 스루(스틱 원뿔 안 앞쪽으로 달리는 동료).
//     차는 일은 actions.js 의 tickKick → releasePass · releaseCross 가 그대로 한다 (받을 동료가 없는 로빙만 여기 releaseClear 가 띄운다).
//
// 사건 (4.4절):
//   shotCharged{by, stage, pf, pt}    stage start · perfect(막대가 창에 들어선 틱) · over · auto · cancel
//   kick{…, band, cls}                 땅 슛: 퍼펙트 kick_perfect, 나머지 kick_shot(정지는 BALANCE.feel.classes.kick_shot.bands[band]).
//                                      걷어내기 kick_clear · 오버헤드 overhead · 헤딩 슛 header_shot · 발리 volley(정확 타이밍 kick_perfect)
//   shot{…, style, grade, band, t, pf, pt, power}   땅 슛 style 'drive' | 'low' | 'knuckle' | 'curl' | 'chip' · grade perfect|good|weak|over,
//                                      공중 슛 kind volley|header|overhead|diving|scissor · style null · grade = 타이밍. 감아차기는 찬 틱에 curve 사건도 낸다
//   ball.shot 의 새 칸: band · grade · dist(찬 자리–골문) · kx(찬 자리 x) · pre(예고 슬로 '' | 'aerial' | 'save' | 'edge' — 한 슛에 하나, FEEL 1.3) ·
//                       topAdj · adj · wy0(애프터터치) · lvx/lvy/lvz · nm · edge · posted(골대에 맞음) (watchShot)
//                       why(골대 언저리로 밀려난 까닭 'over' | 'tap' | 'press' | 'far' | 'late' | '') · mine(사람이 조종해 찼다) · rebound(튀어나온 공 'spill' | 'post' | 'block' | '') (POLISH_SPEC 9.2)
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
import { clamp, clamp01, lerp, wrapAngle, crossed, hyp2, hyp3 } from '../core/math.js';
import { rand } from '../core/rng.js';
import { emit, emitEdge, emitNearMiss, modsOf } from './events.js';
import { setState, addKi } from './players.js';
import { ballKick, ballRadius, predictPath, simulateLaunch, setWobble, ballDrag, massScale } from './physics.js';
import { requestHitStop, requestSlow, SLOW_TAG } from './time.js';
import { abilityOf, atLevel } from '../data/abilities.js';
import { abOf, abLevel, abOnce, abPass, shotMods } from './ability.js';
import { shotFx, strongShot, gkBlock, gkReach } from './keeper.js';
import { dramaOf, reboundOf, standing } from './drama.js';
import { surfaceAt, pitchOf } from './hazards.js';
import { goldCut, farReach, knuckleWide } from './range.js';
import { onHumanPass } from './switching.js';
import { groundPassSpeed, lobPassSpeed, pickReceiver, lobReceiver, lockReceiver, lockedReceiver, startDodge, startSpin, bestCross, mateInBox, airMeet } from './actions.js';
import { dirOf, attackGoalX, yawOf, gauss, isAiControlled, aiDiff, opponentNear, stickOf, aimDir, footFor, footScale, drive, setVel, toFree, cineFor, aimLatched } from './acthelp.js';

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
const CU = SH.curl;
const CH = SH.chip;
const KN = SH.knuckle;
const OH = AE.overhead;
const DV = AE.diving;
const SC = AE.scissor;
const PB = IN.passButtons;
const HC = AE.human;
const TWO_PI = Math.PI * 2;

// ── 슛 (GDD 6.5 · 6.6) ─────────────────────────────────────────────────────────

// 발사각 풀이에 쓰는 임시 값 (상태가 아니다)
const LAUNCH = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
const LOUT = { x: 0, y: 0, z: 0 };

/** 수평 d m 를 가는 데 걸리는 초 (공기 저항만 — 발사각 풀이의 첫 어림). */
function flightTime(match, d, v) {
  const k = ballDrag(match);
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
 * 수평 방향 yaw · 발사각 th · 빠르기 v · 앞구름 top · 옆 회전 wy 로 찬 공이 수평으로 (x0, z0) 에서 (nx, nz) 쪽 거리 dn 의 평면을 지날 때의
 * 옆 자리(평면 위, 겨냥점 기준 +(−nz, nx) 쪽 m). 마그누스 · 저항 · 땅에 닿은 뒤의 구름까지 simulateLaunch 그대로 — 평면 앞뒤 두 점을 잇는다.
 */
function lateralAt(match, x0, y0, z0, yaw, v, th, top, wy, nx, nz, dn) {
  const ux = Math.sin(yaw); const uz = Math.cos(yaw);
  const hz = v * Math.cos(th);
  const a = LAUNCH;
  a.x = x0; a.y = y0; a.z = z0;
  a.vx = ux * hz; a.vy = v * Math.sin(th); a.vz = uz * hz;
  a.wx = top * uz; a.wy = wy; a.wz = -top * ux;
  const cos = Math.max(0.2, ux * nx + uz * nz);
  let n = clamp(Math.floor(flightTime(match, dn / cos, Math.max(hz, 1)) * 60), 2, SH.solve.maxTicks);
  let p0 = 0; let l0 = 0; let p1 = 0; let l1 = 0;
  for (let pass = 0; pass < 2; pass++) {
    simulateLaunch(match, a, n - 1, LOUT);
    p0 = (LOUT.x - x0) * nx + (LOUT.z - z0) * nz; l0 = -(LOUT.x - x0) * nz + (LOUT.z - z0) * nx;
    simulateLaunch(match, a, n, LOUT);
    p1 = (LOUT.x - x0) * nx + (LOUT.z - z0) * nz; l1 = -(LOUT.x - x0) * nz + (LOUT.z - z0) * nx;
    const step = p1 - p0;
    if (step < 1e-6) return l1;
    // 어림한 틱이 평면에서 두 걸음 넘게 떨어져 있으면(땅을 구르며 느려진 공) 한 번 다시 잰다
    const off = Math.round((dn - p1) / step);
    if (pass > 0 || Math.abs(off) < 2) break;
    n = clamp(n + off, 2, SH.solve.maxTicks);
  }
  const step = p1 - p0;
  return l0 + ((l1 - l0) * (dn - p0)) / step;
}

/**
 * 감아차기의 처음 방향 (FOOTBALL2 5.2.1): 겨냥점 (tx, tz) 쪽 골대 바깥(startOutside m)으로 출발해 마그누스로 겨냥점에 휘어 들어오는 좌우 각.
 * 첫 값 = 골대 바깥 자리를 보는 각, 그 뒤 lateralAt(마그누스를 넣은 길)으로 할선법 curl.solveIters 번 (오차 solveTol m). 겨냥점에서 maxBend m 넘게는 벌리지 않는다.
 */
function curlYaw(match, x0, y0, z0, tx, tz, v, th, top, wy, side) {
  let nx = tx - x0; let nz = tz - z0;
  const dn = hyp2(nx, nz) || 1;
  nx /= dn; nz /= dn;
  const base = yawOf(nx, nz);
  const lim = Math.atan(CU.maxBend / dn);
  const out = lerp(CU.startOutside[0], CU.startOutside[1], clamp01((dn - CU.startDist[0]) / (CU.startDist[1] - CU.startDist[0])));
  // yaw 는 atan2(x, z): 겨냥 방향에 수직인 +(−nz, nx) 쪽 m 는 yaw 가 줄어드는 쪽이다 → 각 = base − atan(옆 / 거리)
  let y0w = clamp(yawOf(tx - x0, side * (F.goal.halfWidth + out) - z0), base - lim, base + lim);
  let f0 = lateralAt(match, x0, y0, z0, y0w, v, th, top, wy, nx, nz, dn);
  if (Math.abs(f0) <= CU.solveTol) return y0w;
  let y1w = clamp(y0w + Math.atan(f0 / dn), base - lim, base + lim);
  for (let i = 1; i < CU.solveIters && y1w !== y0w; i++) {
    const f1 = lateralAt(match, x0, y0, z0, y1w, v, th, top, wy, nx, nz, dn);
    if (Math.abs(f1) <= CU.solveTol) return y1w;
    const den = f1 - f0;
    const y2w = clamp(Math.abs(den) < 1e-9 ? y1w + Math.atan(f1 / dn) : y1w - (f1 * (y1w - y0w)) / den, base - lim, base + lim);
    y0w = y1w; f0 = f1; y1w = y2w;
  }
  return y1w;
}

const CHIP = { vh: 0, vy: 0, apex: 0, range: 0 };

/** (vh, vy) 로 띄운 칩(백스핀 포함)의 정점 높이와 땅에 처음 닿는 수평 거리를 CHIP.apex · range 에 (simulateLaunch 세 번). */
function chipProbe(match, x0, y0, z0, ux, uz, vh, vy) {
  const g = pitchOf(match).gravity;
  const top = (CH.backspin * hyp2(vh, vy)) / BALL_R;
  const a = LAUNCH;
  a.x = x0; a.y = y0; a.z = z0;
  a.vx = ux * vh; a.vy = vy; a.vz = uz * vh;
  a.wx = top * uz; a.wy = 0; a.wz = -top * ux;
  const nA = clamp(Math.round((vy / g) * 60), 1, SH.solve.maxTicks);
  simulateLaunch(match, a, nA, LOUT);
  CHIP.apex = LOUT.y;
  // 낙하: 정점에서 떨어지는 시간으로 어림한 틱의 앞 두 점(Δ = 3틱)에서 중력으로 땅(y = r)까지 잇는다
  const nL = clamp(nA + Math.round(Math.sqrt((2 * Math.max(0.05, LOUT.y - BALL_R)) / g) * 60), nA + 5, SH.solve.maxTicks);
  simulateLaunch(match, a, nL - 4, LOUT);
  const d1 = (LOUT.x - x0) * ux + (LOUT.z - z0) * uz; const y1 = LOUT.y;
  simulateLaunch(match, a, nL - 1, LOUT);
  const d2 = (LOUT.x - x0) * ux + (LOUT.z - z0) * uz; const y2 = LOUT.y;
  const dt = 3 / 60;
  const vy2 = (y2 - y1) / dt - 0.5 * g * dt;
  const fall = y2 - BALL_R;
  const t = fall <= 0 || vy2 >= 0 ? 0 : (vy2 + Math.sqrt(vy2 * vy2 + 2 * g * fall)) / g;
  CHIP.range = d2 + ((d2 - d1) / dt) * t;
}

/**
 * 칩슛의 발사 (FOOTBALL2 5.2.2): 정점 H m 를 넘겨 수평 R m 앞에 떨어지는 (vh, vy) 를 CHIP 에. 첫 값은 진공의 포물선, 그 뒤 chipProbe 로
 * 정점 · 낙하점을 재며 chip.solveIters 번 고친다. 빠르기는 vMax(chip.maxSpeed, 오버차지는 × overSpeedScale)까지 — 넘으면 높이(vy)는 지키고 수평 빠르기를 줄인다.
 */
function solveChip(match, x0, y0, z0, ux, uz, R, H, vMax = CH.maxSpeed) {
  const g = pitchOf(match).gravity;
  const rise = Math.max(0.2, H - y0);
  let vy = Math.sqrt(2 * g * rise);
  let vh = R / (vy / g + Math.sqrt((2 * Math.max(0.1, H - BALL_R)) / g));
  const cap = () => { if (hyp2(vh, vy) > vMax) vh = Math.sqrt(Math.max(1, vMax * vMax - vy * vy)); };
  cap();
  for (let i = 0; i < CH.solveIters; i++) {
    chipProbe(match, x0, y0, z0, ux, uz, vh, vy);
    if (!(CHIP.range > 0.5)) break;
    const fy = clamp(Math.sqrt(rise / Math.max(0.2, CHIP.apex - y0)), 0.75, 1.35);
    const fh = clamp(R / CHIP.range, 0.7, 1.45);
    vy *= fy; vh *= fh / fy;
    cap();
  }
  CHIP.vh = vh; CHIP.vy = vy;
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

/** 이 경기가 축구게임식 조작인가 (부록 B.5 — cfg.controlScheme. 없으면 classic). */
function football(match) {
  return match.cfg.controlScheme === 'football';
}

/** 자동 조준의 쪽(±1): 골키퍼 반대쪽, 골키퍼가 가운데면 슈터의 반대쪽(먼 포스트). */
function autoSide(match, p) {
  const gk = opponentGK(match, p);
  return gk.z > 0.05 ? -1 : gk.z < -0.05 ? 1 : (p.z >= 0 ? -1 : 1);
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
  const dist = hyp2(gx - p.x, p.z);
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
        // 축구게임식: 스틱을 골문 정반대로 당긴 것(깔아차기, shot.low)은 좌우 조준이 아니다 → 자동
        if (off < 0 || (football(match) && Math.abs(phi) > Math.PI - SH.low.backDeg * DEG)) auto = true;
        else tz = Math.sign(phi) * (A.innerFrac + (1 - A.innerFrac) * Math.min(1, off / (A.spanDeg * DEG))) * A.goalHalf;
      }
    }
    if (auto) tz = autoSide(match, p) * A.autoSide;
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
  const O = p.d.own;
  const w0 = sweetWidth(O ? O.acc : p.stats.shot, opponentNear(match, p, SW.pressRadius), p.exhausted || p.stamina < SW.tiredStamina) + (O ? O.gold : 0);
  const w = Math.max(SW.min, w0 - goldCut(hyp2(attackGoalX(p) - p.x, p.z), farReach(p)));      // 멀면 금색 칸이 좁다 (12.1, range.js). 막대에 그대로 보인다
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

/** 누른 틱 t 와 창 [pf, pt] 로 본 단계 — 0…autoReleaseTicks 의 모든 틱이 정확히 한 단계다 (창은 풀보다 먼저, 그 다음 오버). */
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
 * 땅 슛의 저절로 정해지는 종류: 반 단계 = 깔아차기 'low', 퍼펙트 + 골까지 knuckle.minDist m 이상 = 무회전 'knuckle', 나머지 'drive'.
 * 감아차기 · 칩슛 · 일부러 깐 슛은 act.style 이 먼저다 (tickCharge → startShotKick).
 */
function groundStyle(band, dist) {
  if (band === 'half') return 'low';
  return band === 'perfect' && dist >= SH.knuckle.minDist ? 'knuckle' : 'drive';
}

/**
 * holdTicks = 뗀 틱에 막대가 보여 주던 값. auto = 끝까지 모아 저절로 나간 슛(언제나 오버).
 * style = 'curl' | 'chip' | 'low' | null(저절로 — groundStyle). 감아차기 · 칩슛은 styleStartup 틱 뒤에 공에 닿는다 (5.7).
 * 칩슛은 킥 sub 'chip'(그림의 칩 동작): actions.tickKick 은 'shot' · 'clear' 만 releaseShot 으로 보내므로 act.done 을 미리 세워 두고
 * 접촉 틱에 chipStep(aftertouch 고리)이 찬다.
 */
export function startShotKick(match, p, holdTicks, auto, oneTouch = false, style = null) {
  if (p.state !== 'charge' || p.sub !== 'shot') sweetWindow(match, p);   // 차지 없이 차는 슛(원터치 · forceShot)도 그 선수의 창으로 본다
  const t = Math.max(holdTicks, SH.tapTicks);
  const c = Math.min(1, t / SH.chargeMaxTicks);
  const perfect = !auto && holdTicks >= p.pf && holdTicks <= p.pt;
  const over = !perfect && (auto || holdTicks >= SH.overchargeTicks);
  const aim = shotAim(match, p);
  const xr = p.x * dirOf(p.team);
  if (!aim.goal) style = null;                       // 골문을 겨누지 않는 슛(보는 방향 · 걷어내기)에는 종류가 없다
  const sub = style === 'chip' ? 'chip' : !aim.goal && xr < 0 ? 'clear' : 'shot';
  const contact = oneTouch ? 1 : style === 'chip' || style === 'curl' ? SH.styleStartup : SH.startupTicks;
  const band = shotBand(t, perfect, over);
  const act = { foot: 'R', contact, done: false, charge: c, perfect, over, to: -1, tx: aim.tx, ty: 0, tz: aim.tz, goal: aim.goal, oneTouch, t, band, style };
  if (sub === 'chip') { act.done = true; act.fired = false; }
  setState(match, p, 'kick', { sub, len: contact + SH.recoveryTicks, act });
}

/** 칩슛의 접촉 (aftertouch 고리 — stepPlayer 의 끝에서 매 틱): 킥 sub 'chip' 이 접촉 틱을 지났으면 찬다. */
function chipStep(match, p) {
  const a = p.act;
  if (!a || a.fired !== false || p.stateTick < a.contact) return;
  a.fired = true;
  if (p.hasBall && match.ball.mode === 'owned') releaseShot(match, p);
}

/** 뗄 때 스틱이 골문 반대쪽으로 low.pullDeg 넘게 당겨져 있는가 (축구게임식의 일부러 깐 슛). */
function pulledLow(match, p) {
  if (p.ctrl < 0 || !football(match)) return false;
  const s = stickOf(p);
  if (s.m < IN.aimNeutral) return false;
  const gx = attackGoalX(p) - p.x;
  const d = hyp2(gx, p.z) || 1;
  return (s.x * gx - s.z * p.z) / (d * s.m) <= Math.cos(SH.low.pullDeg * DEG);
}

/** debugScenario({type:'shot'}): 공을 가진 p 가 charge(0…1) 만큼 모은 슛을 지금 찬다. tz = 노릴 자리의 z (훈련장): 없으면 지금 규칙대로 */
export function forceShot(match, p, charge, tz) {
  if (!p.hasBall || match.ball.mode !== 'owned') return false;
  startShotKick(match, p, Math.round(clamp(charge, 0, 1) * SH.chargeMaxTicks), false);
  if (Number.isFinite(tz) && p.state === 'kick' && p.act.goal) { p.act.tz = tz; p.act.fixZ = true; }
  return true;
}

export function shotError(match, p, ux, uz, perfect, over, scale) {
  const E = SH.error;
  const O = p.d.own;
  let sd = (10 - (O ? O.acc : p.stats.shot)) * E.perStat;
  if (p.sprinting) sd += E.sprint;
  if (opponentNear(match, p, E.pressureRadius)) sd += E.pressure;
  if (Math.abs(wrapAngle(yawOf(ux, uz) - p.yaw)) > Math.PI / 3) sd += E.offBalance;
  if (perfect) sd *= SH.perfectErrorScale;
  if (over) sd *= SH.overErrorScale;
  sd *= O ? scale * O.accMul : scale;
  if (isAiControlled(match, p)) {
    // GAMEPLAY_SPEC §5.3: AI 의 오차는 골문에서 aiErrFrom m 를 넘는 m 마다 aiErrPerM 씩 커진다 (먼 슛이 거의 다 골문으로 가지 않게)
    const S = BALANCE.ai.utility.shoot;
    const dG = hyp2(attackGoalX(p) - p.x, p.z);
    sd *= aiDiff(match, p).aimError * (1 + S.aiErrPerM * Math.max(0, dG - S.aiErrFrom));
  }
  return { h: gauss(match.rng.sim) * sd, v: gauss(match.rng.sim) * sd * E.verticalScale };
}

// ── 아까운 슛 (POLISH_SPEC 2.3, 숫자는 BALANCE.drama.miss) ──────────────────────

const OFF = { tz: 0, h: 0, why: '' };

/** 차는 사람을 앞이나 옆에서 막아선 상대 필드 선수가 pressureRadius m 안에 있는가. 골키퍼와 등 뒤의 상대, 서 있지 않은 상대는 세지 않는다 */
function facedUp(match, p) {
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.isGK || !standing(o)) continue;
    const dx = o.x - p.x; const dz = o.z - p.z;
    if (dx * fx + dz * fz >= 0 && hyp2(dx, dz) <= SH.error.pressureRadius) return true;
  }
  return false;
}

/** 빈 골문인가: 상대 골키퍼가 공과 두 골대를 잇는 세모 안에 서 있지 않다 (쓰러졌거나, 공보다 앞에 나왔거나, 옆으로 비켜났다) */
function openGoal(match, p) {
  const gk = opponentGK(match, p);
  if (!gk || !standing(gk)) return true;
  const b = match.ball;
  const gx = attackGoalX(p);
  const f = (gk.x - b.x) / ((gx - b.x) || 1e-6);                      // 공에서 골라인까지 가운데 골키퍼의 자리 (0…1)
  if (f <= 0) return true;
  const u = Math.min(1, f);
  return Math.abs(gk.z - b.z * (1 - u)) > F.goal.halfWidth * u + PL.radius;
}

/**
 * 퍼펙트가 아닌 골문 슛이 골대 언저리로 밀려나는가. 까닭마다의 확률을 더해(max 까지) 난수 한 번으로 정하고, 가장 큰 까닭이 why 다.
 * 골문까지 near[0] m 안이면 0 이고 near[1] m 에서 온전하다. 빈 골문에는 쓰지 않는다: 코앞의 골은 들어가야 한다.
 * steady 중거리 한 방(도전 모드의 기술)을 쓴 슛: 멀다는 까닭은 세지 않는다.
 * band 땅 슛의 단계(공중 슛은 null) · timing 공중 슛의 때(땅 슛은 null) · d 골문까지 m · tz · h 겨냥 · low 일부러 깐 슛(크로스바를 넘지 않고 옆으로만 밀린다). 꺼진 경기는 null 이고 난수를 뽑지 않는다.
 */
function missShape(match, p, band, timing, d, tz, h, low = false, steady = false) {
  const M = dramaOf(match, 'miss');
  if (!M || d <= M.near[0] || openGoal(match, p)) return null;
  let sum = 0; let top = 0; let why = '';
  const over = band === 'over';
  if (over) { sum = top = M.over; why = 'over'; } else if (band === 'tap') { sum = top = M.tap; why = 'tap'; }
  if (facedUp(match, p)) { sum += M.press; if (M.press > top) { top = M.press; why = 'press'; } }
  const far = steady ? 0 : Math.min(M.far.max, (d - M.far.from) * M.far.perM);
  if (far > 0) { sum += far; if (far > top) { top = far; why = 'far'; } }
  const late = timing === 'sloppy' ? M.late : timing === 'ok' ? M.ok : 0;
  if (late > 0) { sum += late; if (late > top) { top = late; why = 'late'; } }
  if (sum <= 0) return null;
  const rng = match.rng.sim;
  if (rand(rng) >= Math.min(M.max, sum) * clamp01((d - M.near[0]) / (M.near[1] - M.near[0]))) return null;
  const o = OFF;
  o.tz = tz; o.h = h; o.why = why;
  if (over && !low && rand(rng) < M.high[2]) { o.h = F.goal.height + M.high[0] + rand(rng) * (M.high[1] - M.high[0]); return o; }
  const side = Math.abs(tz) > 0.3 ? Math.sign(tz) : rand(rng) < 0.5 ? -1 : 1;
  o.tz = side * (F.goal.halfWidth + M.wide[0] + rand(rng) * (M.wide[1] - M.wide[0]));
  return o;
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

/** 퍼펙트 땅볼 슛의 느린 화면 (PLAY3 2.6, balance.shot.slow). 걷어내기 · 공중 슛 · 우리 진영에서 찬 공에는 없다. */
function perfectSlow(match, p) {
  const S = SH.slow; const b = match.ball; const s = b.shot; const dir = dirOf(p.team);
  if (match.phase !== 'play' || s.pre || !s.onTarget || b.x * dir <= 0 || hyp2(L * dir - b.x, b.z) > S.maxDist) return;
  const fx = shotFx(match);
  if (match.simTick - fx.shotT < S.cooldown || match.time.slows.some((q) => q.tag === SLOW_TAG.flight)) return;
  if (match.cfg.mode === 'practice' && (fx.shotN += 1) > S.practiceMax) return;
  requestSlow(match, S.scale, S.ticks, SLOW_TAG.shot, -1);
  s.pre = 'shot';
  fx.shotT = match.simTick;
}

/** x = { style, grade, band, t, pre, why } (사건 계약의 칸 · pre = 이미 건 예고 슬로 · why = 골대 언저리로 밀려난 까닭). */
export function finishShot(match, p, kind, c, perfect, over, v, tx, ty, tz, x) {
  const b = match.ball;
  const dist = hyp2(tx - b.x, tz - b.z);
  const onTarget = predictOnTarget(match, dirOf(p.team));
  const style = x && x.style ? x.style : null;
  const ground = !!(x && x.band);
  const rebound = reboundOf(match, p.team);
  b.shot = {
    by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, onTarget, tick: match.simTick, after: SH.aftertouch.ticks, curved: false,
    style, knuckle: style === 'knuckle', wobble: 0,
    band: ground ? x.band : null, grade: x ? x.grade : null, dist, kx: b.x, pre: x && x.pre ? x.pre : '', posted: false,
    topAdj: 0, adj: 0, wy0: b.wy, lvx: b.vx, lvy: b.vy, lvz: b.vz, nm: false, edge: false,
    why: x && x.why ? x.why : '', mine: p.ctrl >= 0, rebound,
  };
  const st = match.teams[p.team].stats;
  st.shots += 1; p.rec.shots += 1;
  if (onTarget) { st.onTarget += 1; addKi(match, p, KI.shotOnTarget, 'shotOnTarget'); }
  emit(match, 'shot', {
    by: p.id, team: p.team, kind, charge: c, perfect, over, speed: v, x: b.x, y: b.y, z: b.z, tx, ty, tz, onTarget, dist,
    style, grade: x ? x.grade : null, band: ground ? x.band : null, t: ground ? x.t : null,
    pf: ground ? p.pf : null, pt: ground ? p.pt : null, power: v / p.d.shotMax, ...(rebound ? { rebound } : null),
  });
  if (ground && perfect) perfectSlow(match, p);
}

export function releaseShot(match, p) {
  const a = p.act;
  const b = match.ball;
  if (p.sub === 'clear') return releaseClear(match, p);
  let tx = a.tx; let tz = a.tz;
  if (a.goal && !a.fixZ) { const aim = shotAim(match, p); if (aim.goal) { tx = aim.tx; tz = aim.tz; } }
  let ux = tx - b.x; let uz = tz - b.z;
  let d = hyp2(ux, uz) || 1;
  ux /= d; uz /= d;
  const t = a.t == null ? Math.round(a.charge * SH.chargeMaxTicks) : a.t;
  const band = a.band || shotBand(Math.max(t, SH.tapTicks), a.perfect, a.over);
  const g = gradeOf(band, t, a.charge, p.d.shotMax);
  const Q = band === 'perfect' ? dramaOf(match, 'perfect') : null;                            // 금색 칸의 값 (POLISH_SPEC 2.9): 퍼펙트의 빠르기에만 곱한다
  if (Q) { g.v *= Q.speed; g.top *= Q.speed; }
  // 종류는 차는 틱의 거리로 (보는 방향으로 차는 슛은 무회전 · 감아차기 · 칩이 아니다)
  let style = a.style || groundStyle(band, a.goal ? d : 0);
  if (!a.goal && (style === 'curl' || style === 'chip')) style = 'drive';
  const tRec = a.t == null ? null : a.t;
  const M = a.goal && abOf(p) ? shotMods(match, p, { style, band, dist: d }) : null;          // 도전 모드의 슛 기술 (SHOP_SPEC 4.5). 없으면 아래의 줄은 하나도 돌지 않는다
  if (style === 'chip') { releaseChip(match, p, tx, tz, band, M ? g.err * M.error : g.err, tRec); if (M) shotDone(match, p, M); return; }
  const curl = style === 'curl';
  const fs = footScale(p, ux, uz);
  let v = g.v * fs; let h = g.h; let errScale = g.err * (2 - fs);
  let top = style === 'knuckle' ? 0 : g.top;
  if (style === 'knuckle') {
    // 무회전은 어디로 흔들릴지 모른다: 겨냥을 골대 · 크로스바에서 흔들림만큼 안쪽으로 당긴다 (흔들린 공이 틀 안에 남게)
    h = Math.min(h, KN.maxHeight);
    const wide = knuckleWide(d, M && M.near ? M.near : KN.near);        // 춤추는 무회전은 나갔다 돌아오므로 더 멀리서도 옆을 겨눈다
    if (Math.abs(tz) > wide) {
      tz = tz < 0 ? -wide : wide;
      ux = tx - b.x; uz = tz - b.z;
      d = hyp2(ux, uz) || 1;
      ux /= d; uz /= d;
    }
  }
  const off = a.goal && !a.perfect ? missShape(match, p, band, null, d, tz, h, style === 'low', !!M && M.steady) : null;       // 골대 언저리로 밀려난 슛
  if (off) {
    tz = off.tz; h = off.h; errScale *= BALANCE.drama.miss.err;
    ux = tx - b.x; uz = tz - b.z;
    d = hyp2(ux, uz) || 1;
    ux /= d; uz /= d;
  }
  let wy = 0;
  const side = tz >= 0 ? 1 : -1;
  if (curl) {
    // 감아차기 (5.2.1): 그 틱의 v(t) × speedScale, 오차 × errorScale. 옆 회전은 겨냥한 구석의 골대 바깥에서 안쪽으로 휘는 쪽
    v = (SH.speedMin + (p.d.shotMax - SH.speedMin) * Math.pow(a.charge, SH.curveExp)) * CU.speedScale * fs;
    top = ((g.top * v) / g.v) * CU.topScale;
    errScale *= CU.errorScale;
    wy = (CU.spinBase + (CU.spinPerStat * ((p.d.own ? p.d.own.spin : p.stats.tech) - 1)) / 9) * (a.perfect ? CU.perfectSpin : a.over ? CU.overSpin : 1) * side * dirOf(p.team);
  } else if (style === 'low' && band !== 'half') {
    // 일부러 깐 슛: 그 힘 그대로 낮게 (반 단계의 높이 · 회전)
    h = SH.lowHeight[1]; top = (SH.spin.low * v) / BALL_R;
  }
  if (M) { v *= M.speed; top *= M.spin; wy *= M.spin; errScale *= M.error; }
  const y0 = Math.max(b.y, ballRadius(b));
  // 골문을 겨눈 슛만 할선법으로 푼다. 보는 방향으로 차는 슛(골문을 등짐 · 30 m 밖)은 20 m 앞을 겨눈 첫 어림 그대로
  let hi = SH.elevation.maxBase + SH.elevation.maxPerCharge * a.charge;
  if (style === 'low') hi = Math.min(hi, SH.elevation.lowMax);          // 깔아차기는 뜨지 않는다: 멀면 땅에 맞고 미끄러져 간다
  const theta = solveElevation(match, b.x, y0, b.z, ux, uz, d, v, top, h, SH.elevation.min, hi, a.goal ? SH.solve.iters : 0);
  const yaw = curl ? curlYaw(match, b.x, y0, b.z, tx, tz, v, theta, top, wy, side) : yawOf(ux, uz);
  const err = shotError(match, p, ux, uz, a.perfect, a.over, errScale);
  const ang = yaw + err.h;
  const th = Math.max(0, theta + err.v);
  ux = Math.sin(ang); uz = Math.cos(ang);
  const hz = v * Math.cos(th);
  const foot = footFor(p, ux, uz);
  a.foot = foot;
  VEL.x = ux * hz; VEL.y = v * Math.sin(th); VEL.z = uz * hz;
  SPIN.x = top * uz; SPIN.y = wy; SPIN.z = -top * ux;
  // 정지(FEEL 1.3 · F-03): 퍼펙트는 kick_perfect 등급 그대로, 나머지는 kick_shot 의 단계 표(bands)
  const bd = a.perfect ? null : FEEL_CLS.kick_shot && FEEL_CLS.kick_shot.bands ? FEEL_CLS.kick_shot.bands[band] : null;
  ballKick(match, p, VEL, SPIN, { kind: 'shot', foot, cls: a.perfect ? 'kick_perfect' : 'kick_shot', feelCls: bd ? null : undefined, mag: a.charge, band });
  // 무회전 (5.2.3): 흔들림을 켠다 — 위상은 언제나 난수 세 번. 발사각은 위에서 흔들림 없이 풀었다(슈터도 흔들림을 모른다)
  if (style === 'knuckle') {
    const rng = match.rng.sim;
    const p1 = rand(rng) * TWO_PI; const p2 = rand(rng) * TWO_PI; const p3 = rand(rng) * TWO_PI;
    // 춤추는 무회전은 같은 세 난수를 '나갔다 돌아오는' 위상(±90°)으로 접는다: 한쪽으로 흘러 빗나가지 않고, 겨냥한 줄의 옆에서 춤춘다
    if (M && M.shake > 0) setWobble(b, { t0: match.simTick, A0: KN.amp * M.shake, p1: fold(p1), p2: fold(p2), p3: fold(p3) });
    else setWobble(b, { t0: match.simTick, A0: KN.amp, p1, p2, p3 });
  }
  if (bd && match.phase === 'play') { IDS[0] = p.id; requestHitStop(match, bd.hitStop, bd.scope === 'global' ? 'global' : 'local', IDS); }
  finishShot(match, p, 'normal', a.charge, a.perfect, a.over, v, tx, h, tz, { style, grade: shotGrade(band), band, t: tRec, why: off ? off.why : '' });
  if (curl) curveEvent(match, p, b);
  if (M) shotDone(match, p, M);
}

const fold = (p) => (p < Math.PI ? 0.5 : 1.5) * Math.PI;

/** 슛 기술의 나머지를 공에 싣고 사건을 낸다: read 골키퍼의 늦어짐(ai/gk.js) · thruMax · thruKeep 뚫는 몸의 수와 남는 빠르기(actions.shotThrough). ab 는 그 기술의 id */
function shotDone(match, p, M) {
  const s = match.ball.shot;
  if (!s) return;
  s.ab = M.id;
  if (M.read > 0) s.read = M.read;
  if (M.thru > 0) { s.thruMax = M.thru; s.thruKeep = M.keep; }
  abOnce(match, p, M.id, -1, !!s.onTarget);
}

/** 감아차기를 찬 틱의 curve 사건 (한 슛에 한 번 — 애프터터치가 다시 내지 않는다). */
function curveEvent(match, p, b) {
  const s = b.shot;
  if (!s || s.curved) return;
  s.curved = true;
  const sp = hyp2(b.vx, b.vz) || 1;
  emit(match, 'curve', { by: p.id, side: b.wy < 0 ? 1 : -1, top: Math.round(((b.wx * b.vz - b.wz * b.vx) / sp) * 100) / 100 });
}

/** 정점 H 의 포물선이 찬 자리에서 수평 s m (전체 R m) 를 지날 때 높이 need 를 넘으려면 필요한 정점 (진공의 포물선 — 저항이 있으면 뒤쪽이 더 높다). */
function apexFor(y0, need, s, R) {
  const u = s / R;
  return y0 + (need - y0) / (4 * u * (1 - u));
}

/**
 * 칩슛 (5.2.2): 골키퍼 위로 넘겨 골라인 앞 landBefore m 에 떨어뜨린다. 정점 = max(apexMin, gk.reachY + apexOverGK) — 길 위에 골키퍼가 서 있으면
 * 그 손이 닿는 곳(keeper.keeperCapture 의 칩 규칙: 앞뒤 armReach + 몸에서는 gk.chip.highY, 머리 위 topReach 에서는 reachY) 위로 clearGK 만큼
 * 지나도록 더 높인다(apexMax 까지). 등급은 떨어지는 자리의 오차(m)만 바꾼다. 좌우 오차는 보통 슛과 같은 식.
 * 오버차지: 골라인 뒤 landErr.over m 를 겨누고 골라인에서 크로스바 위 overClear m 를 지나게 정점을 올린다 — 길게 넘어간다.
 */
function releaseChip(match, p, tx, tz, band, errScale, tRec) {
  const b = match.ball;
  const a = p.act;
  const sgn = dirOf(p.team);
  const grade = shotGrade(band);
  const over = grade === 'over';
  const y0 = Math.max(b.y, ballRadius(b));
  const r = ballRadius(b);
  let ux = tx - b.x; let uz = tz - b.z;
  const d = hyp2(ux, uz) || 1;
  ux /= d; uz /= d;
  const E = CH.landErr;
  const mid = (CH.landBefore[0] + CH.landBefore[1]) / 2;
  let R; let H = Math.max(CH.apexMin, BALANCE.gk.reachY + CH.apexOverGK);
  let vMax = CH.maxSpeed;
  if (over) {
    R = d + E.over;
    H = Math.min(CH.overApexMax, Math.max(H, apexFor(y0, F.goal.height + CH.overClear, d, R)));
    vMax *= CH.overSpeedScale;
  } else {
    const off = (rand(match.rng.sim) * 2 - 1) * (E[grade] === undefined ? E.good : E[grade]);
    R = Math.max(CH.minRange, d - mid / Math.max(0.2, ux * sgn) + off);
    const gk = opponentGK(match, p);
    if (gk && gk.state !== 'out' && Math.abs((gk.x - b.x) * uz - (gk.z - b.z) * ux) <= CH.gkLateral) {
      const G = BALANCE.gk;
      const along = (gk.x - b.x) * ux + (gk.z - b.z) * uz;
      const wide = G.armReach + PL.radius + r; const top = G.chip.topReach + r;
      const lo = CH.gkSpan[0] * R; const hi = CH.gkSpan[1] * R;
      let need = H;
      for (let i = 0; i < 4; i++) {
        const s = along + (i === 0 ? -wide : i === 1 ? wide : i === 2 ? -top : top);
        if (s <= lo || s >= hi) continue;
        need = Math.max(need, apexFor(y0, (i < 2 ? G.chip.highY : G.reachY) + r + CH.clearGK, s, R));
      }
      H = Math.min(CH.apexMax, need);
    }
  }
  solveChip(match, b.x, y0, b.z, ux, uz, R, H, vMax);
  const err = shotError(match, p, ux, uz, a.perfect, a.over, errScale * (2 - footScale(p, ux, uz)));
  const ang = yawOf(ux, uz) + err.h;
  ux = Math.sin(ang); uz = Math.cos(ang);
  const v = hyp2(CHIP.vh, CHIP.vy);
  const top = (CH.backspin * v) / BALL_R;
  const foot = footFor(p, ux, uz);
  a.foot = foot;
  VEL.x = ux * CHIP.vh; VEL.y = CHIP.vy; VEL.z = uz * CHIP.vh;
  SPIN.x = top * uz; SPIN.y = 0; SPIN.z = -top * ux;
  const bd = a.perfect ? null : FEEL_CLS.kick_shot && FEEL_CLS.kick_shot.bands ? FEEL_CLS.kick_shot.bands[band] : null;
  ballKick(match, p, VEL, SPIN, { kind: 'shot', foot, cls: a.perfect ? 'kick_perfect' : 'kick_shot', feelCls: bd ? null : undefined, mag: a.charge, band });
  if (bd && match.phase === 'play') { IDS[0] = p.id; requestHitStop(match, bd.hitStop, bd.scope === 'global' ? 'global' : 'local', IDS); }
  finishShot(match, p, 'normal', a.charge, a.perfect, a.over, v, tx, over ? F.goal.height + CH.overClear : BALL_R, tz, { style: 'chip', grade, band, t: tRec });
}

export function releaseClear(match, p) {
  const a = p.act;
  if (a.lobSpace) { releaseLobSpace(match, p); return; }
  const C = AE.clearance;
  const ux = Math.sin(p.yaw); const uz = Math.cos(p.yaw);
  const v = Math.min(lobPassSpeed(match, C.distance, C.angle), PS.lob.speedMax / massScale(match));
  ballKick(match, p, { x: ux * v * Math.cos(C.angle), y: v * Math.sin(C.angle), z: uz * v * Math.cos(C.angle) }, null, { kind: 'clear', foot: 'R', cls: 'kick_clear', mag: a.charge, band: a.band || null });
}

/**
 * 애프터터치 (FOOTBALL2 4.3): 슛이 떠난 뒤 aftertouch.ticks 틱 동안 스틱이 공의 회전을 조금 바꾼다.
 * 위아래(top): 스틱을 공이 가는 쪽으로 = 떨어뜨리기, 반대로 = 띄우기 — 찬 순간 회전에서 ±topMax 까지.
 * 옆: 감아차기(style 'curl')만, 찬 순간 옆 회전의 ±curlSideScale 까지. 오버차지(빗맞은 공)는 조절할 수 없다(overScale).
 */
export function aftertouch(match, p) {
  if (p.state === 'kick' && p.sub === 'chip') chipStep(match, p);
  const b = match.ball;
  const s = b.shot;
  if (!s || s.by !== p.id || b.mode !== 'free' || s.after <= 0 || s.ab === 'ab_knuckle') return;          // 춤추는 무회전은 스틱을 밀고 있어도 회전이 붙지 않는다: 회전이 붙으면 흔들림이 꺼진다
  const A = SH.aftertouch;
  const scale = s.over ? A.overScale : 1;
  if (!(scale > 0)) return;
  const st = stickOf(p);
  if (st.m < IN.aimNeutral) return;
  const sp = hyp2(b.vx, b.vz);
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
  const tMin = 2 + AE.leadExtra;                    // 준비 동작(5.7): 접촉까지 적어도 이만큼
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = PATH[k];
    if (q.t < tMin || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = hyp2(q.x - p.x, q.z - p.z);
    if (d <= AE.reach && d < bestD - 1e-6) { best = q; bestD = d; }
  }
  if (best) return { t: best.t, x: best.x, y: best.y, z: best.z };
  return diveMeet(match, p, n, tMin);
}

/**
 * 다이빙 헤딩으로만 닿는 자리 (5.3): 슛 누름(B 선입력 · 크로스 준비 'b')이 있고 diving.minSpeed 넘게 달리는 선수는 aerial.reach 밖
 * diving.reachMax 까지의 낮은 공(diving.yMin–yMax)에 몸을 던진다 — 몸 방향 ±cone 안의 가장 가까운 예측 자리.
 */
function diveMeet(match, p, n, tMin) {
  if (p.speed < DV.minSpeed || !(p.buf.b > 0 || match.core.pl[p.id].aerArm === 'b')) return null;
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = PATH[k];
    if (q.t < tMin || q.y < DV.yMin || q.y > DV.yMax) continue;
    const dx = q.x - p.x; const dz = q.z - p.z;
    const d = hyp2(dx, dz);
    if (d > DV.reachMax || d >= bestD - 1e-6) continue;
    if (Math.abs(wrapAngle(yawOf(dx, dz) - p.yaw)) > DV.cone) continue;
    if ((d / q.t) * 60 > DV.lungeSpeed) continue;                 // 몸을 던져도 닿지 못하는 자리
    best = q; bestD = d;
  }
  return best ? { t: best.t, x: best.x, y: best.y, z: best.z } : null;
}

/** 이상적인 접촉 틱 t 에 대해 지금 누른 것이 정확한가 (±perfectTicks). */
export function aerialTiming(t, wide = 0) {
  return Math.abs(t - AERIAL_LEAD) <= AE.timing.perfectTicks + wide ? 'perfect' : 'sloppy';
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

/** 사람이 조종하는 p 가 동료의 크로스를 받는 중인가 — 머리를 대는 규칙(PLAY3 2.5 · B.6)은 이때만 쓴다. */
function humanCross(match, p) {
  return p.ctrl >= 0 && mateCross(match, p);
}

/** 누른 틱에서 접촉까지 lead 틱 남았을 때의 등급 (사람 · 동료 크로스): 8–16 정확, 5–40 좋음, 5 안은 늦음. */
function crossTiming(lead, wide = 0) {
  return lead >= HC.perfect[0] - wide && lead <= HC.perfect[1] + wide ? 'perfect' : lead >= HC.press[0] ? 'ok' : 'sloppy';
}

/** 지금 공이 p 의 동료가 찬, 날아가는 크로스인가. 그 뒤에 누가 머리 · 몸으로 건드렸으면 크로스는 끝났다 (E4 — 헤딩 고리가 남지 않게). */
export function mateCross(match, p) {
  const b = match.ball;
  const pass = b.pass;
  if (b.mode !== 'free' || b.grounded || !pass || pass.kind !== 'cross' || pass.from < 0 || pass.from === p.id || b.lastTouch !== pass.from) return false;
  return match.players[pass.from].team === p.team;
}

/** 크로스의 예측 경로 가운데 p 에 수평으로 가장 가까운 높이 맞는 점 { t, x, y, z, d } (arm.radius 밖이면 null). */
export function armPoint(match, p) {
  const n = armPath(match);
  let best = null; let bestD = Infinity;
  for (let k = 0; k < n; k++) {
    const q = ARM_PATH[k];
    if (q.t < 2 || q.y < AE.minBallY || q.y > AE.header.yMax) continue;
    const d = hyp2(q.x - p.x, q.z - p.z);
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
  return armable(match, p);
}

/**
 * 지금 A · B 를 누르면 준비가 되는가: 공의 길이 arm.radius 안을 지나거나, 사람이 받을 크로스에 만남 자리가 있다 —
 * 아직 그 자리로 달려가는 중이라 길에서 멀어도, 공이 아직 멀어도 누름이 버려지지 않는다 (PLAY3 2.5 · N5: 크로스는 80틱쯤 나는데
 * 도착 40틱 전부터만 받으니 앞쪽 절반에 한 번 누른 사람은 헤딩을 못 했다). 너무 이른 누름은 crossTiming 이 '좋음' 으로 매긴다.
 */
export function armable(match, p) {
  if (armPoint(match, p)) return true;
  if (p.ctrl < 0 || match.ball.pass.to !== p.id) return false;
  return !!airMeet(match, p);
}

/** 준비가 풀리는 틱 수(누른 틱부터): 사람이 받을 크로스는 닿는 틱 + armExtra 까지, 아니면 press 의 끝 + armExtra. AI 는 arm.windowTicks. */
function armLife(match, p, pl) {
  if (p.ctrl < 0) return ARM.windowTicks;
  const pass = match.ball.pass;
  const far = pass && pass.to === p.id && Number.isFinite(pass.arrive) ? pass.arrive - pl.aerArmT : 0;
  return Math.max(HC.press[1], far) + HC.armExtra;
}

/** 조종하는 선수가 받을 동료의 크로스가 머리에 닿기까지 남은 틱 (hint.hd). press 의 끝보다 멀거나 받는 중이 아니면 −1. */
export function crossArrive(match, p) {
  if (p.hasBall || !humanCross(match, p)) return -1;
  if (p.state === 'aerial') return p.act && !p.act.done ? Math.max(0, Math.round(p.act.contact - p.stateTick)) : -1;
  const near = armPoint(match, p);
  if (!near && match.ball.pass.to !== p.id) return -1;
  const m = aerialMeet(match, p) || (match.ball.pass.to === p.id ? airMeet(match, p) : null) || near;
  return m && m.t <= HC.press[1] ? Math.round(m.t) : -1;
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

/** 준비한 누름의 타이밍: 누른 틱에서 접촉 틱까지가 AERIAL_LEAD ±perfectTicks 면 'perfect', 아니면 'ok'. 사람은 crossTiming. */
export function armTiming(match, pl, meet, human = false, wide = 0) {
  const lead = match.simTick + meet.t - pl.aerArmT;
  if (human) return crossTiming(lead, wide);
  return Math.abs(lead - AERIAL_LEAD) <= AE.timing.perfectTicks + wide ? 'perfect' : 'ok';
}

/** 준비한 선수: 만나는 자리가 생기면 공중 동작으로. 들어갔으면 true. 준비가 끝났으면(시간 · 공) 푼다. */
export function armedStep(match, p) {
  const pl = match.core.pl[p.id];
  if (!pl.aerArm) return false;
  if (p.hasBall || !mateCross(match, p) || match.simTick - pl.aerArmT > armLife(match, p, pl)) { disarm(pl); return false; }
  const meet = aerialMeet(match, p);
  if (!meet) return false;
  const shoot = pl.aerArm === 'b';
  const timing = armTiming(match, pl, meet, p.ctrl >= 0, headWide(p));
  disarm(pl);
  startAerial(match, p, meet, shoot, timing);
  return true;
}

/**
 * 준비한 선수의 자동 다가가기 (drive 뒤): 만나는 자리 쪽으로 (준비한 자리에서 maxStep m 까지). 스틱을 90° 넘게 반대로 밀면 그 크로스 동안 풀린다.
 * 사람이 받을 크로스는 공중 만남 자리(actions.airMeet)까지 걸음 제한 없이 가고, 멀면 전력으로 뛴다 (PLAY3 2.5).
 */
export function armSteer(match, p) {
  const pl = match.core.pl[p.id];
  if ((pl.fbK || pl.fbP) && buttonPass(match, p, pl)) return;
  if (!pl.aerArm) return;
  if (p.hasBall || !mateCross(match, p)) { disarm(pl); return; }
  if (pl.aerOff) return;
  const own = p.ctrl >= 0 && match.ball.pass.to === p.id ? airMeet(match, p) : null;
  const t = own || armPoint(match, p);
  if (!t) return;
  const dx = t.x - p.x; const dz = t.z - p.z;
  const d = hyp2(dx, dz);
  if (d < 0.15) {
    pl.tvx = 0; pl.tvz = 0;
    if (own && pl.aerArm === 'b') { pl.tyaw = yawOf(attackGoalX(p) - p.x, -p.z); pl.turn = PL.turn.run; }
    return;
  }
  const ux = dx / d; const uz = dz / d;
  const s = stickOf(p);
  if (s.m >= IN.aimNeutral && (s.x * ux + s.z * uz) / s.m < 0) { pl.aerOff = true; return; }
  if (!own && hyp2(p.x - pl.aerX, p.z - pl.aerZ) >= ARM.maxStep) { pl.tvx = 0; pl.tvz = 0; return; }
  const need = own && d > CR.human.meet.sprintFrom ? p.d.sprintSpeed : (d / Math.max(1, t.t)) * 60;
  const speed = Math.min(Math.max(need, p.d.runSpeed * 0.6), p.d.sprintSpeed) * surfaceAt(match, p.x, p.z).moveScale;
  pl.tvx = ux * speed; pl.tvz = uz * speed;
  pl.alongYaw = false;
  // 슛 준비면 몸을 상대 골문 쪽으로 열고, 헤딩 패스면 공 쪽을 본다
  if (pl.aerArm === 'b') { const gx = attackGoalX(p); pl.tyaw = yawOf(gx - p.x, -p.z); } else pl.tyaw = yawOf(ux, uz);
  pl.turn = PL.turn.run;
}

// ── 전용 패스 단추 (FOOTBALL2 부록 B.5) ────────────────────────────────────────
// input.js 가 누름을 풀어 core.pl[id] 에 요청을 둔다: fbK = 'ground' | 'firm' | 'lob' | 'through', fbH = 누른 틱, fbT = 요청이 사라지는 match.tick.
// fbP = 방금 누른 단추의 종류(받을 동료 미리 보기 passAim 을 한 번 낸다). 공을 가진 자유 상태의 틱에 kick 상태로 들어가고, 차는 일은
// actions.js 의 tickKick → releasePass(sub 'ground' · 'firm' · 'through' · 'lob') · releaseCross(act.cross) 가 지금 규칙 그대로 한다.

const PT = PS.target;

function oppDist(match, team, x, z) {
  let best = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === team || o.state === 'out') continue;
    const d = hyp2(o.x - x, o.z - z);
    if (d < best) best = d;
  }
  return best;
}

/**
 * 사람의 스루를 받을 동료 (PLAY3 2.1): 스틱 원뿔 안에서 앞쪽(pass.through.human.minForward m 넘게)에 있고, 앞으로 달리거나 침투 신호를 낸 선수를 먼저
 * (점수는 passButtons.through). 앞에 아무도 없으면 스틱 ±human.cone · dist m 안에서 각(도) + 0.5·거리가 가장 작은 동료 — 옆 · 뒤의 동료에게도 스루다.
 */
function throughReceiver(match, p, aim) {
  const TH = PB.through;
  const H = PS.through.human;
  const dir = dirOf(p.team);
  const ay = yawOf(aim.x, aim.z);
  let best = null; let bestS = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out') continue;
    const dx = q.x - p.x; const dz = q.z - p.z;
    const d = hyp2(dx, dz);
    if (d < TH.minDist || d > TH.maxDist || dx * dir <= H.minForward) continue;
    const ang = Math.abs(wrapAngle(yawOf(dx, dz) - ay));
    if (ang > TH.coneMax) continue;
    const sp = hyp2(q.vx, q.vz);
    const run = sp > PS.through.runMinSpeed && (q.vx * dir) / sp >= PS.through.runMinDot;
    const sc = ang / TH.cone + TH.distWeight * d - (run ? TH.runBonus : 0) - (q.call === 2 ? TH.callBonus : 0)
      + TH.markWeight * Math.max(0, (TH.markRadius - oppDist(match, p.team, q.x, q.z)) / TH.markRadius);
    if (sc < bestS - 1e-9) { best = q; bestS = sc; }
  }
  if (best) return best;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const q = l_[i_];
    if (q.team !== p.team || q.id === p.id || q.isGK || q.state === 'out') continue;
    const dx = q.x - p.x; const dz = q.z - p.z;
    const d = hyp2(dx, dz);
    if (d < H.dist[0] || d > H.dist[1]) continue;
    const ang = Math.abs(wrapAngle(yawOf(dx, dz) - ay));
    if (ang > H.cone) continue;
    const sc = ang * (180 / Math.PI) + PT.human.distW * d;
    if (sc < bestS - 1e-9) { best = q; bestS = sc; }
  }
  return best;
}

function inCrossZone(p) {
  return p.x * dirOf(p.team) >= CR.zone.minX && Math.abs(p.z) >= CR.zone.minAbsZ;
}

function inCrossBox(q) {
  return q.x * dirOf(q.team) >= CR.boxReceiver.minX && Math.abs(q.z) <= CR.boxReceiver.maxAbsZ;
}

const PLAN = { q: null, sub: 'ground', cross: false, zone: '', space: false, dist: 0 };

/**
 * 단추 패스의 계획을 PLAN 에: 받을 동료 q · 킥 sub · 크로스(구역) · 빈 곳 로빙(space, dist).
 *   ground · firm  누른 틱에 고른 동료(잠금), 없으면 actions.pickReceiver (스틱이 먼저). 그도 없으면 스틱 쪽 빈 곳(짧게 · 길게).
 *   through        throughReceiver — 언제나 스루. 스틱 ±60° 안에 동료가 없을 때만 pickReceiver 의 동료(없으면 빈 곳)에게 센 패스이고 종류도 'firm' 이다.
 *   lob            크로스 구역이고 (상자 안에 서 있는 동료가 있거나 스틱이 상자 쪽 ±cross.aimCone · 중립)이면 크로스 — 누른 길이와 상관없이 받을 동료와
 *                  자리를 actions.bestCross 가 함께 고른다. 제때 닿을 동료가 하나도 없을 때만 누른 길이로 구역(가까운 골대 → 페널티 지점 → 먼 골대). 아니면 누른 틱의 동료(잠금) → actions.lobReceiver → 모든 거리의 동료, 그래도 없으면
 *                  누른 길이 = 거리의 빈 곳으로 띄운다.
 */
function planButtonPass(match, p, kind, hold, aim) {
  const o = PLAN;
  const pl = match.core.pl[p.id];
  o.q = null; o.sub = kind; o.cross = false; o.zone = ''; o.space = false; o.dist = 0;
  if (kind === 'ground' || kind === 'firm') { o.q = lockedReceiver(match, p, pl, 's', aim) || pickReceiver(match, p, { aim }); return o; }
  if (kind === 'through') {
    o.q = throughReceiver(match, p, aim);
    if (!o.q) { o.q = pickReceiver(match, p, { aim }); o.sub = 'firm'; }
    return o;
  }
  const LB = PB.lob;
  const want = lerp(LB.dist[0], LB.dist[1], clamp01((hold - LB.hold[0]) / (LB.hold[1] - LB.hold[0])));
  if (inCrossZone(p)) {
    const q = pickReceiver(match, p, { aim, air: true });
    const qIn = !!q && !q.isGK && inCrossBox(q);
    const dir = dirOf(p.team);
    const toBox = yawOf(CR.boxCentre.x * dir - p.x, CR.boxCentre.z * (p.z >= 0 ? 1 : -1) - p.z);
    // 상자 안에 서 있는 동료가 있으면 스틱이 터치라인을 따라가도 크로스 (PLAY3 2.5). 아직 상자로 달려드는 중이어도 제때 닿을 동료가 있고
    // 스틱이 앞쪽이면 크로스다 (N3: 골라인 13 m 에서 줄을 따라 달리며 톡 누른 A 의 절반이 로빙이 되어 상대에게 갔다). 뒤로 민 스틱은 지금처럼 로빙
    const sure = qIn || !aim.stick || mateInBox(match, p) || Math.abs(wrapAngle(yawOf(aim.x, aim.z) - toBox)) <= CR.aimCone;
    const h = sure || aim.x * dir > 0 ? bestCross(match, p) : null;
    if (sure || h) {
      o.cross = true; o.q = h ? h.q : qIn ? q : null;
      if (!o.q) o.zone = hold < PB.cross.zoneHold[0] ? 'near' : hold < PB.cross.zoneHold[1] ? 'spot' : 'far';
      return o;
    }
  }
  const q = lockedReceiver(match, p, pl, 'a', aim) || lobReceiver(match, p, aim) || pickReceiver(match, p, { aim, air: true, minDist: PS.lob.minDist });
  o.q = q;
  if (!q) { o.space = true; o.dist = want; }
  return o;
}

/**
 * 맡아 둔 단추 패스를 처리한다 (armSteer 고리 — 자유 상태의 선수에게 매 틱). 공을 가졌으면 kick 상태로 들어가고 true.
 * 공이 아직 오는 중이면(받기 직전의 누름) 요청은 fbT 까지 남는다.
 */
function buttonPass(match, p, pl) {
  if (p.ctrl < 0) { pl.fbK = ''; pl.fbP = ''; return false; }
  const own = p.hasBall && match.ball.mode === 'owned';
  if (pl.fbP) {
    // 누른 틱의 미리 보기 (FEEL F-14): 받을 동료 · 종류. 그 동료를 잠근다 — 뗄 때까지 스틱이 lockTurn 넘게 돌아가지 않으면 그대로 (PLAY3 2.1)
    pl.lkK = '';
    if (own) {
      const aim = aimLatched(match, p, 1);
      const plan = planButtonPass(match, p, pl.fbP, PB.lob.hold[0], aim);
      if (!plan.cross && pl.fbP !== 'through') lockReceiver(pl, pl.fbP === 'lob' ? 'a' : 's', plan.q, aim);
      emit(match, 'passAim', { by: p.id, to: plan.q ? plan.q.id : -1, kind: plan.cross ? 'cross' : plan.sub });
    }
    pl.fbP = '';
  }
  if (!pl.fbK) return false;
  if (match.tick > pl.fbT) { pl.fbK = ''; return false; }
  if (!own) return false;
  const kind = pl.fbK; const hold = pl.fbH || 0;
  pl.fbK = '';
  const aim = aimLatched(match, p, hold + 1);
  const plan = planButtonPass(match, p, kind, hold, aim);
  pl.lkK = '';
  const q = plan.q;
  const far = plan.sub === 'ground' ? PS.space.shortDist : PS.space.longDist;
  const act = {
    foot: 'R', contact: PS.startupTicks, done: false, charge: 0, perfect: false, to: q ? q.id : -1,
    tx: q ? q.x : p.x + aim.x * far, ty: 0, tz: q ? q.z : p.z + aim.z * far, ax: aim.x, az: aim.z, human: true,
  };
  let sub = plan.sub;
  if (plan.cross) { act.cross = true; act.zone = plan.zone; }
  if (plan.space) {
    // 받을 동료가 없는 로빙: 스틱 쪽 그 거리의 빈 곳으로 띄운다 — tickKick 이 'clear' 를 releaseShot → releaseClear → releaseLobSpace 로 보낸다
    sub = 'clear'; act.lobSpace = true;
    act.tx = clamp(p.x + aim.x * plan.dist, -L + PS.space.edgeMargin, L - PS.space.edgeMargin);
    act.tz = clamp(p.z + aim.z * plan.dist, -F.halfWidth + 1.5, F.halfWidth - 1.5);
  }
  setState(match, p, 'kick', { sub, len: PS.startupTicks + PS.recoveryTicks, act });
  return true;
}

/** 빈 곳 로빙 (받을 동료 없음): act.tx · tz 로 passButtons.lob.spaceAngle 의 띄운 공. 패스로 센다 (사건 · 기록 · 넘겨받기는 releasePass 와 같다). */
function releaseLobSpace(match, p) {
  const b = match.ball;
  const a = p.act;
  let ux = a.tx - b.x; let uz = a.tz - b.z;
  const d = Math.max(1, hyp2(ux, uz));
  ux /= d; uz /= d;
  const th = PB.lob.spaceAngle;
  const v = Math.min(lobPassSpeed(match, d, th), PS.lob.speedMax / massScale(match));
  const foot = footFor(p, ux, uz);
  a.foot = foot;
  VEL.x = ux * v * Math.cos(th); VEL.y = v * Math.sin(th); VEL.z = uz * v * Math.cos(th);
  SPIN.x = -uz * PS.lob.backspin; SPIN.y = 0; SPIN.z = ux * PS.lob.backspin;
  ballKick(match, p, VEL, SPIN, { kind: 'lob', foot, cls: 'kick_pass', mag: null });
  b.pass = { from: p.id, to: -1, kind: 'lob', tick: match.simTick, oneTouch: false, kickX: b.x, kickZ: b.z, kickTick: match.simTick };
  emit(match, 'pass', { by: p.id, to: -1, kind: 'lob', x: b.x, y: b.y, z: b.z, tx: a.tx, tz: a.tz, speed: hyp3(b.vx, b.vy, b.vz), oneTouch: false });
  match.teams[p.team].stats.passes += 1;
  p.rec.passes += 1;
  onHumanPass(match, p, null, a.tx, a.tz);
}

/** 머리 높이의 공이 가까이(hint 의 "헤딩" 과 같은 식) 떠 있는가 — 그동안 A · B 는 타격 · 태클로 쓰지 않고 선입력으로 남긴다. */
export function aerialNear(match, p) {
  const b = match.ball;
  return b.mode === 'free' && !b.grounded && b.y > AE.minBallY && hyp2(b.x - p.x, b.z - p.z) < AE.reach * 2;
}

/**
 * 공중 슛(B)의 종류 (FOOTBALL2 5.3 — 위에서부터 처음 맞는 것). dist = 만나는 자리까지의 수평 거리(누른 틱).
 *   1 오버헤드   공 overhead.yMin–yMax, 골문을 facingAway 넘게 등졌거나 (스틱을 골문 반대로 pullAway 넘게 당김 + minAway 넘게 등짐)
 *   2 다이빙 헤딩 공 diving.yMin–yMax, 거리 reachMin–reachMax, 선수 빠르기 ≥ minSpeed, 몸 방향 ±cone 안
 *   3 가위차기   공 scissor.yMin–yMax, 거리 ≤ reach, 공이 오는 길과 몸 방향의 각 ≥ sideAngle (옆에서 오는 공)
 *   4 헤딩       공 ≥ header.yMin
 *   5 발리       그 밖의 낮은 공 (volley.reach 안이 보통 — 밖이면 발을 뻗어 맞힌다)
 */
export function aerialKind(match, p, meet) {
  if (humanCross(match, p)) return crossKind(p, meet);
  const gx = attackGoalX(p) - p.x;
  const away = Math.abs(wrapAngle(yawOf(gx, -p.z) - p.yaw));
  const dx = meet.x - p.x; const dz = meet.z - p.z;
  const dist = hyp2(dx, dz);
  if (meet.y >= OH.yMin && meet.y <= OH.yMax) {
    if (away > OH.facingAway) return 'overhead';
    const s = stickOf(p);
    if (s.m >= IN.aimNeutral && away >= OH.minAway) {
      const gd = hyp2(gx, p.z) || 1;
      if ((s.x * gx - s.z * p.z) / (gd * s.m) <= Math.cos(OH.pullAway)) return 'overhead';
    }
  }
  if (meet.y >= DV.yMin && meet.y <= DV.yMax && dist >= DV.reachMin && dist <= DV.reachMax && p.speed >= DV.minSpeed
    && Math.abs(wrapAngle(yawOf(dx, dz) - p.yaw)) <= DV.cone) return 'diving';
  if (meet.y >= SC.yMin && meet.y <= SC.yMax && dist <= SC.reach) {
    const b = match.ball;
    const sp = hyp2(b.vx, b.vz);
    if (sp > 1) {
      // 공이 오는 길(선)과 몸 방향의 각: 0 = 앞뒤로 오는 공, 90° = 옆에서 오는 공
      const c = Math.abs((b.vx * Math.sin(p.yaw) + b.vz * Math.cos(p.yaw)) / sp);
      if (c <= Math.cos(SC.sideAngle)) return 'scissor';
    }
  }
  return meet.y >= AE.header.yMin ? 'header' : 'volley';
}

/**
 * 사람이 동료의 크로스에 머리를 댈 때의 종류 (PLAY3 2.5): 골문을 보고 있는 것으로 친다. 오버헤드는 스틱을 골문 반대로 당기고 있을 때만,
 * 달리는 중에 거리가 맞는 낮은 공이면 다이빙 헤딩, header.yMin 위는 헤딩, 그 밖은 발리.
 */
function crossKind(p, meet) {
  if (meet.y >= OH.yMin && meet.y <= OH.yMax) {
    const s = stickOf(p);
    const gx = attackGoalX(p) - p.x;
    if (s.m >= IN.aimNeutral && (s.x * gx - s.z * p.z) / ((hyp2(gx, p.z) || 1) * s.m) <= Math.cos(OH.pullAway)) return 'overhead';
  }
  const dist = hyp2(meet.x - p.x, meet.z - p.z);
  if (meet.y >= DV.yMin && meet.y <= DV.yMax && dist >= DV.reachMin && dist <= DV.reachMax && p.speed >= DV.minSpeed) return 'diving';
  return meet.y >= AE.header.yMin ? 'header' : 'volley';
}

const HEAD = abilityOf('ab_head');
/** 떡메 헤딩이 정확한 틱을 넓히는 몫 (±틱). 없으면 0 */
function headWide(p) { const lv = abLevel(p, 'ab_head'); return lv > 0 ? atLevel(HEAD.window, lv) - AE.timing.perfectTicks : 0; }

export function startAerial(match, p, meet, shoot, timingOverride) {
  const cross = humanCross(match, p);
  const sub = shoot ? aerialKind(match, p, meet) : 'headerPass';
  const wide = headWide(p);
  const timing = timingOverride || (cross ? crossTiming(meet.t, wide) : aerialTiming(meet.t, wide));
  const jump = meet.y > AE.header.yMin;
  const dive = sub === 'diving';
  // 다이빙 헤딩은 찬 뒤 엎드렸다 일어난다 (넉다운이 아니다 — 상태는 aerial 그대로, 그동안 움직이지 못한다)
  const len = meet.t + (dive ? DV.downTicks + DV.getupTicks : AE.recoveryTicks);
  setState(match, p, 'aerial', { sub, len, act: { foot: jump || dive ? 'head' : 'R', contact: meet.t, done: false, timing, jump, mx: meet.x, mz: meet.z } });
  if (cross && shoot && sub !== 'overhead') p.act.face = true;      // 접촉까지 골문 쪽으로 몸을 돌린다 (tickAerial)
  const dx = meet.x - p.x; const dz = meet.z - p.z;
  const dist = hyp2(dx, dz);
  if (dist > 0.05) setVel(p, dx / dist, dz / dist, Math.min(dive ? DV.lungeSpeed : AE.lungeSpeed, (dist / meet.t) * 60));
  if (jump) {
    const hd = abLevel(p, 'ab_head'), O = p.d.own, up = hd > 0 ? atLevel(HEAD.jump, hd) : PL.jump.vel;
    p.vy = (O ? Math.min(AE.jumpCap, up + (O.jump - PL.jump.vel)) : up) * pitchOf(match).jumpScale;      // 기술의 뛰는 힘 위에 내 몸의 몫을 더한다 (GROW_SPEC 2.3)
    p.grounded = false;
    match.core.pl[p.id].airborneSelf = true;
    emit(match, 'jump', { by: p.id, kind: 'aerial', x: p.x, z: p.z });
  }
}

/** 공중 경합 (GDD 6.7): 같은 공을 노리고 떠 있던 상대보다 먼저 닿으면 기력 +0.08. */
export function aerialContest(match, p) {
  const b = match.ball;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state !== 'aerial' || !o.act || o.act.done) continue;
    if (hyp2(o.x - b.x, o.z - b.z) > AE.reach + PL.radius) continue;
    addKi(match, p, KI.aerialWin, 'aerialWin');
    return;
  }
}

export function duelScore(match, p) {
  const DU = AE.duel;
  const xr = p.x * dirOf(p.team);
  const ownBox = xr <= -(L - F.goalArea.depth) && Math.abs(p.z) <= F.goalArea.halfWidth + 1;
  const score = DU.perfectBonus * (p.act && p.act.timing === 'perfect' ? 1 : 0) + DU.powerWeight * p.stats.power
    + DU.defenderBonus * (ownBox ? 1 : 0) + DU.noise * rand(match.rng.sim) + (p.d.own ? p.d.own.duel : 0);
  const hd = abLevel(p, 'ab_head');
  return hd > 0 ? score + atLevel(HEAD.duel, hd) : score;
}

/**
 * 공중 경합의 판정 (GAMEPLAY_SPEC §3.6): p 가 접촉하는 틱에 같은 공을 노리는 상대가 ±tieTicks 안에 접촉하고 공 radius 안이면 한 번 견준다.
 * 진 쪽은 헛손질(whiff). p 가 지면 이긴 상대가 지금 공을 친다. p 가 쳐도 되면 true.
 */
export function aerialDuel(match, p) {
  const b = match.ball;
  const DU = AE.duel;
  let rival = null; let rivalD = Infinity;
  for (let i_ = 0, l_ = match.players; i_ < l_.length; i_++) { const o = l_[i_];
    if (o.team === p.team || o.state !== 'aerial' || !o.act || o.act.done) continue;
    if (Math.abs(o.act.contact - o.stateTick) > DU.tieTicks) continue;
    const d = hyp2(o.x - b.x, o.z - b.z);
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
    const l = hyp2(ux, uz) || 1; ux /= l; uz /= l;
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
    const d = hyp2(tx - b.x, tz - b.z) || 1;
    v = Math.min(AE.headerPassMaxSpeed, groundPassSpeed(match, d, PS.ground.arriveSpeed, AE.headerPassMaxSpeed));
  } else {
    tx = b.x + aim.x * HP.spaceDist; tz = b.z + aim.z * HP.spaceDist;
    v = HP.spaceSpeed;
  }
  const d = hyp2(tx - b.x, tz - b.z) || 1;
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
  if (b.mode !== 'free' || hyp2(b.x - p.x, b.z - p.z) > 1.2 || b.y > AE.header.yMax + 0.3) {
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
  const hd = a.foot === 'head' ? abLevel(p, 'ab_head') : 0;                                  // 떡메 헤딩
  if (p.sub === 'headerPass') { releaseHeaderPass(match, p); if (hd > 0) abPass(match, p, 'ab_head', -1); return; }
  const def = AE[p.sub];
  // 헤딩 · 발리 슛은 B 로 '골문으로' 무장한 것: 떨어지는 자리로 달려가느라 골문을 등졌어도 골문을 노린다 (몸이 돌아간 만큼
  // shotError 의 offBalance 가 오차를 더한다). 걷어내기처럼 보는 방향으로 날리지 않는다
  const aim = shotAim(match, p, true);
  let tx = aim.tx; let tz = aim.tz;
  // 옆에서 온 크로스를 스틱 없이 머리에 대면 가까운 골대로 (PLAY3 2.5): 골키퍼는 공을 따라 가까운 골대 쪽에 와 있어도, 먼 골대는 몸을 다 돌려야 하는 각이다
  if (humanCross(match, p) && Math.abs(b.z) > HC.nearPostZ && stickOf(p).m < IN.aimNeutral) tz = Math.sign(b.z) * SH.aim.autoSide;
  // 오버헤드는 골문을 등지고(스틱도 골문 반대로 당긴 채) 찬다: 스틱으로 구석을 고르지 않고 골키퍼 반대쪽 (5.3 — 공중 슛도 4.3 의 자동 조준)
  if (p.sub === 'overhead') { tx = attackGoalX(p); tz = autoSide(match, p) * AE.overhead.aimZ; }
  const off = perfect ? null : missShape(match, p, null, a.timing, hyp2(tx - b.x, tz - b.z), tz, AE.aim.height);
  if (off) tz = off.tz;
  let ux = tx - b.x; let uz = tz - b.z;
  const d = hyp2(ux, uz) || 1;
  ux /= d; uz /= d;
  let v = p.d.shotMax * def.speedScale * tScale;
  const O = p.d.own;
  if (O) v *= O.headV;
  if (hd > 0) v *= HEAD.speed;
  const AA = AE.aim;
  // 공이 뜬 자리에서 골라인의 aim.height 로 — 땅 슛과 같은 할선법 (FOOTBALL2 4.3: 모든 슛의 발사각)
  const th = solveElevation(match, b.x, b.y, b.z, ux, uz, d, v, 0, AA.height, AA.elMin, AA.solveMax);
  // 오버헤드는 등진 자세가 바른 자세다: '돌아서 차는' 오차(error.offBalance)를 받지 않는다 — 어려움은 aerial.overhead.errorScale 이 맡는다
  const oh = p.sub === 'overhead';
  const err = shotError(match, p, oh ? Math.sin(p.yaw) : ux, oh ? Math.cos(p.yaw) : uz, false, false, def.errorScale * tErr * (off ? BALANCE.drama.miss.err : 1) * (O ? O.headE : 1));
  const ang = yawOf(ux, uz) + err.h;
  const el = clamp(th + err.v, AA.elMin, AA.elMax);
  ux = Math.sin(ang); uz = Math.cos(ang);
  const hz = v * Math.cos(el);
  // 사건의 cls = 시간의 등급 (FOOTBALL2 4.4 · FEEL 1.3): 헤딩 슛 header_shot · 오버헤드 overhead · 발리 volley(정확 타이밍 kick_perfect)
  //   다이빙 헤딩 header_shot · 가위차기 kick_shot(정확 타이밍 kick_perfect)
  const cls = p.sub === 'header' || p.sub === 'diving' ? 'header_shot' : p.sub === 'overhead' ? 'overhead'
    : perfect ? 'kick_perfect' : p.sub === 'scissor' ? 'kick_shot' : 'volley';
  VEL.x = ux * hz; VEL.y = v * Math.sin(el); VEL.z = uz * hz;
  ballKick(match, p, VEL, null, { kind: p.sub, foot: a.foot === 'head' ? 'head' : 'R', cls, mag: 1 });
  finishShot(match, p, p.sub, 1, perfect, false, v, tx, AA.height, tz, { style: null, grade: a.timing, band: null, t: null, pre: a.slow ? 'aerial' : '', why: off ? off.why : '' });
  if (hd > 0) { b.shot.ab = 'ab_head'; abOnce(match, p, 'ab_head', -1, !!b.shot.onTarget); }
  b.pass = null;                                   // 골문으로 간 공은 더는 크로스 · 패스가 아니다 (E4: 헤딩 고리 · 받기 도움 · 패스 성공이 이 공을 따라가지 않게)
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
    // 필살기를 이어 쓰는 손짓 (GROW_SPEC 3.2): 필살 슛을 모으다가 감아차기 손짓을 하면 필살 돌파가 나간다. 돌파를 쓸 수 없으면 아무 일 없이 계속 모은다
    const cee = p.ctrl >= 0 && p.buf.c > 0;      // 자판과 패드의 C
    if (match.core.own && p.d.own && a.kind === 'shot' && (cee || p.cmd.shotMod === 'curl' || pl.fbMod === 'curl')) {
      p.cmd.shotMod = null; if (cee) p.buf.c = 0;
      const sp = modsOf(match).specials;
      if (sp.canUseSpecial(match, p, 'dribble').ok) {
        pl.relS = 0; a.requested = true; a.kind = 'dribble';
        if (!sp.requestSpecial(match, p, 'dribble', 0) && p.state === 'charge') toFree(match, p);
        return;
      }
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
  // 종류 바꾸기 (5.2): cmd.shotMod(차지 중 A · 터치 밀기 · AI)는 받은 틱(차지 minTicks 전이면 그 틱)에 찬다 — a.fire 에 맡아 둔다.
  // 보조 단추(mod1 감아차기 · mod2 칩, input.js 가 pl.fbMod 로)는 누른 적이 있으면 뗄 때의 슛이 그 종류다 — a.mod.
  if (p.cmd.shotMod) { a.fire = p.cmd.shotMod === 'chip' ? 'chip' : 'curl'; p.cmd.shotMod = null; }
  if (pl.fbMod) a.mod = pl.fbMod;
  if (p.buf.c > 0) {
    p.buf.c = 0;
    // 차지 중 C: 사람이 curl.minTicks 뒤에 누르면 감아차기, 그 전(일부러 하는 속임 동작)과 AI 는 지금처럼 취소 → 스핀
    if (p.ctrl >= 0 && prev >= CU.minTicks) a.fire = 'curl';
    else {
      emit(match, 'shotCharged', { by: p.id, stage: 'cancel', pf: p.pf, pt: p.pt });
      if (p.cdSpin <= 0) { toFree(match, p); startSpin(match, p); } else { toFree(match, p); startDodge(match, p); }
      return;
    }
  }
  drive(match, p, PL.speed.chargeMoveScale, PL.turn.chargeScale);
  if (a.fire && prev >= (a.fire === 'chip' ? CH.minTicks : CU.minTicks)) { pl.relB = 0; startShotKick(match, p, Math.round(prev), false, false, a.fire); return; }
  // 뗌: 판정하는 값은 뗀 틱에 막대가 보여 주던 값(prev) — 누른 실제 틱 수(relB)가 아니다. B 가 이미 떨어져 있는 차지(선입력 탭)도 여기서 찬다
  if (pl.relB > 0 || !p.cmd.b) {
    pl.relB = 0;
    startShotKick(match, p, Math.round(prev), false, false, a.fire || a.mod || (pulledLow(match, p) ? 'low' : null));
    return;
  }
  if (crossed(prev, p.stateTick, p.pf)) emit(match, 'shotCharged', { by: p.id, stage: 'perfect', pf: p.pf, pt: p.pt });
  if (crossed(prev, p.stateTick, SH.overchargeTicks)) emit(match, 'shotCharged', { by: p.id, stage: 'over', pf: p.pf, pt: p.pt });
  if (p.stateTick >= SH.autoReleaseTicks) {
    emit(match, 'shotCharged', { by: p.id, stage: 'auto', pf: p.pf, pt: p.pt });
    startShotKick(match, p, Math.round(p.stateTick), true, false, a.mod || null);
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
  if (a.face && !a.done) {
    const m = HC.turnPerTick * p.ts;
    p.yaw = wrapAngle(p.yaw + clamp(wrapAngle(yawOf(attackGoalX(p) - p.x, -p.z) - p.yaw), -m, m));
    match.core.pl[p.id].tyaw = p.yaw;
  }
  if (!a.done && !a.slow) aerialSlow(match, p, a);
  if (!a.done && crossed(prev, p.stateTick, a.contact)) { a.done = true; releaseAerial(match, p); }
  if (a.done && p.grounded) { p.vx *= 0.8; p.vz *= 0.8; }
  if (p.stateTick >= p.stateLen && p.grounded) toFree(match, p);
}

// ── 날아가는 슛 지켜보기 (S6, FEEL F-08 · F-09) ───────────────────────────────

const CROSS_EPS = 0.005;   // 한 틱 안의 저항으로 줄어드는 거리(약 2 mm)보다 조금 넉넉한 여유 — 측정 오차이지 균형 값이 아니다

function eventThisTick(match, type) {
  for (let i_ = 0, l_ = match.events; i_ < l_.length; i_++) { const e = l_[i_]; if (e.type === type) return true; }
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
  if (hyp3(b.vx, b.vy, b.vz) < E.minSpeed) return;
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
        for (let i_ = 0, l_ = match.events; i_ < l_.length; i_++) { const e = l_[i_];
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
        emitNearMiss(match, s.by, over ? 'over' : 'wide', Math.round(Math.max(0, over ? yOut : zOut) * 100) / 100, sgn * plane, cy, cz, s.why, s.mine);
      }
    } else if (!s.edge) {
      const vxs = b.vx * sgn;
      if (vxs > 1e-6 && ((plane - bx) / vxs) * 60 <= SH.edge.ticks) { s.edge = true; edgeCheck(match, s, sgn, plane); }
    }
  }
  s.lvx = b.vx; s.lvy = b.vy; s.lvz = b.vz;
  fx.live = true; fx.tick = s.tick; fx.by = s.by; fx.team = s.team; fx.on = !!s.onTarget; fx.sup = strongShot(s);
  fx.sp = hyp3(b.vx, b.vy, b.vz);
}
